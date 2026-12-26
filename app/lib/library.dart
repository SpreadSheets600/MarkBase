import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api.dart';

String folderParent(String path) {
  final i = path.lastIndexOf(' / ');
  return i < 0 ? '' : path.substring(0, i);
}

bool isInside(String path, String folder) => path == folder || path.startsWith('$folder / ');

bool isBrowserRoot(String path) =>
    const ['Bookmarks bar', 'Other bookmarks', 'Bookmarks menu', 'Mobile bookmarks'].contains(path);

class LibraryStore extends ChangeNotifier {
  final _api = MarkBaseApi();

  List<Bookmark> bookmarks = [];
  List<Note> notes = [];
  String inbox = 'Other bookmarks / Inbox';
  String phase = 'idle';
  String error = '';

  final ValueNotifier<String> folder = ValueNotifier('');

  final ValueNotifier<bool> compact = ValueNotifier(false);

  final Set<String> selected = {};
  bool get selecting => selected.isNotEmpty;

  Future<void> loadPrefs() async {
    compact.value = (await SharedPreferences.getInstance()).getBool('compact') ?? false;
  }

  Future<void> setCompact(bool value) async {
    compact.value = value;
    await (await SharedPreferences.getInstance()).setBool('compact', value);
  }

  void toggleSelected(String id) {
    if (!selected.remove(id)) selected.add(id);
    notifyListeners();
  }

  void clearSelection() {
    selected.clear();
    notifyListeners();
  }

  Future<void> trashSelected() async {
    final ids = selected.toList();
    selected.clear();
    bookmarks = bookmarks.where((b) => !ids.contains(b.id)).toList();
    notifyListeners();
    await _api.trash(ids);
  }

  Future<void> moveSelected(String folder) async {
    final ids = selected.toList();
    selected.clear();
    await _api.move(ids, folder);
    await refresh();
  }

  /// Every folder and ancestor in tree order; counts include subfolders.
  Map<String, int> get folders {
    final m = <String, int>{};
    for (final b in bookmarks) {
      for (var f = b.folder; f.isNotEmpty; f = folderParent(f)) {
        m[f] = (m[f] ?? 0) + 1;
      }
    }
    String key(String path) => path.replaceAll(' / ', '\u0000');
    return Map.fromEntries(m.entries.toList()..sort((a, b) => key(a.key).compareTo(key(b.key))));
  }

  Map<String, int> childFolders(String parent) => Map.fromEntries(folders.entries.where((e) => folderParent(e.key) == parent));

  Future<void> refresh() async {
    if (!await _api.isConfigured()) {
      phase = 'unconfigured';
      bookmarks = [];
      notifyListeners();
      return;
    }
    if (bookmarks.isEmpty) {
      bookmarks = await _api.cachedBookmarks();
      phase = bookmarks.isEmpty ? 'loading' : 'ok';
      notifyListeners();
    }
    try {
      bookmarks = await _api.fetchBookmarks();
      inbox = await _api.inbox();
      phase = 'ok';
      error = '';
    } on ApiException catch (e) {
      error = e.message;
      phase = bookmarks.isEmpty ? 'error' : 'ok';
    }
    notifyListeners();
    _enrichSoon();
  }

  Future<void> _enrichSoon() async {
    try {
      final r = await _api.enrich();
      if (r > 0) {
        bookmarks = await _api.fetchBookmarks();
        notifyListeners();
      }
    } on ApiException {
      return;
    }
  }

  Future<void> loadNotes() async {
    try {
      notes = await _api.notes();
    } on ApiException catch (e) {
      error = e.message;
    }
    notifyListeners();
  }

  Future<void> restore(Bookmark b) async {
    await _api.restore([b.id]);
    await refresh();
  }

  Future<void> move(Bookmark b, String folder) async {
    await _api.move([b.id], folder);
    await refresh();
  }

  Future<void> trash(Bookmark b) async {
    bookmarks = bookmarks.where((x) => x.id != b.id).toList();
    notifyListeners();
    await _api.trash([b.id]);
  }

  Future<void> add(String url, String title, String folder) async {
    await _api.addBookmark(url, title, folder);
    await refresh();
  }

  Future<void> edit(Bookmark b, String url, String title, String folder) async {
    await _api.updateBookmark(b.id, url, title, folder);
    await refresh();
  }

  Future<void> setInbox(String folder) async {
    inbox = await _api.setInbox(folder);
    notifyListeners();
  }

  Future<void> renameFolder(String from, String to) async {
    await _api.renameFolder(from, to);
    if (isInside(folder.value, from)) folder.value = to + folder.value.substring(from.length);
    await refresh();
  }

  Future<void> deleteFolder(String path) async {
    await _api.deleteFolder(path);
    if (isInside(folder.value, path)) folder.value = folderParent(path);
    await refresh();
  }

  Future<List<Bookmark>> search(String q) => _api.search(q);

  void notifyListeners_() {
    phase = 'unconfigured';
    notifyListeners();
  }
}

final library = LibraryStore();
