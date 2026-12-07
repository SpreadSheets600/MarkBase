import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api.dart';

/// App-wide library state: bookmarks + notes, with a cached-first refresh.
class LibraryStore extends ChangeNotifier {
  final _api = MarkBaseApi();

  List<Bookmark> bookmarks = [];
  List<Note> notes = [];
  String inbox = 'Other bookmarks / Inbox';
  String phase = 'idle'; // idle | loading | ok | error | unconfigured
  String error = '';

  /// Folder selected from the Collections tab ('' = all).
  final ValueNotifier<String> folder = ValueNotifier('');

  /// Compact rows instead of large cards, remembered between launches.
  final ValueNotifier<bool> compact = ValueNotifier(false);

  /// Ids picked with a long-press; non-empty means the library is in selection mode.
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

  Map<String, int> get folders {
    final m = <String, int>{};
    for (final b in bookmarks) {
      if (b.folder.isEmpty) continue;
      m[b.folder] = (m[b.folder] ?? 0) + 1;
    }
    return Map.fromEntries(m.entries.toList()..sort((a, b) => a.key.compareTo(b.key)));
  }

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
    // Thumbnails and page text are fetched server-side; nudge it in the background.
    _enrichSoon();
  }

  Future<void> _enrichSoon() async {
    try {
      final r = await _api.enrich();
      if (r > 0) {
        bookmarks = await _api.fetchBookmarks();
        notifyListeners();
      }
    } catch (_) {/* best effort */}
  }

  Future<void> loadNotes() async {
    try {
      notes = await _api.notes();
      notifyListeners();
    } catch (_) {/* shown as empty */}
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

  Future<void> renameFolder(String from, String to) async {
    await _api.renameFolder(from, to);
    await refresh();
  }

  Future<void> deleteFolder(String path) async {
    await _api.deleteFolder(path);
    await refresh();
  }

  Future<List<Bookmark>> search(String q) => _api.search(q);

  void notifyListeners_() {
    phase = 'unconfigured';
    notifyListeners();
  }
}

final library = LibraryStore();
