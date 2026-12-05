import 'package:material_ui/material_ui.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shadcn_ui/shadcn_ui.dart';

import '../api.dart';
import '../library.dart';

/// Bookmarks in the trash: restore them or remove them for good.
class TrashScreen extends StatefulWidget {
  const TrashScreen({super.key});

  @override
  State<TrashScreen> createState() => _TrashScreenState();
}

class _TrashScreenState extends State<TrashScreen> {
  final _api = MarkBaseApi();
  List<Bookmark>? _items;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final items = await _api.trashed();
      if (mounted) setState(() => _items = items);
    } on ApiException {
      if (mounted) setState(() => _items = []);
    }
  }

  Future<void> _act(Bookmark b, {required bool restore}) async {
    setState(() => _items = _items?.where((x) => x.id != b.id).toList());
    if (restore) {
      await library.restore(b);
    } else {
      await _api.purge([b.id]);
    }
  }

  @override
  Widget build(BuildContext context) {
    final scheme = ShadTheme.of(context).colorScheme;
    final items = _items;
    return Scaffold(
      backgroundColor: scheme.background,
      appBar: AppBar(
        backgroundColor: scheme.background,
        elevation: 0,
        title: Text('Trash', style: GoogleFonts.geist(fontSize: 17, color: scheme.foreground)),
      ),
      body: items == null
          ? const Center(child: CircularProgressIndicator())
          : items.isEmpty
              ? Center(child: Text('Trash is empty.', style: GoogleFonts.geist(color: scheme.mutedForeground)))
              : ListView.builder(
                  padding: const EdgeInsets.fromLTRB(8, 8, 8, 32),
                  itemCount: items.length,
                  itemBuilder: (_, i) {
                    final b = items[i];
                    return ListTile(
                      title: Text(b.title.isNotEmpty ? b.title : b.host, maxLines: 1, overflow: TextOverflow.ellipsis),
                      subtitle: Text(b.host, maxLines: 1, overflow: TextOverflow.ellipsis),
                      trailing: Row(mainAxisSize: MainAxisSize.min, children: [
                        IconButton(
                          tooltip: 'Restore',
                          icon: const Icon(Icons.restore_rounded),
                          onPressed: () => _act(b, restore: true),
                        ),
                        IconButton(
                          tooltip: 'Delete forever',
                          icon: Icon(Icons.delete_forever_rounded, color: scheme.destructive),
                          onPressed: () => _act(b, restore: false),
                        ),
                      ]),
                    );
                  },
                ),
    );
  }
}
