import 'package:material_ui/material_ui.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shadcn_ui/shadcn_ui.dart';

import '../library.dart';
import '../widgets.dart';

void _actions(BuildContext context, String path) {
  showModalBottomSheet<void>(
    context: context,
    builder: (ctx) => SafeArea(
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        ListTile(
          leading: const Icon(Icons.edit_outlined),
          title: const Text('Rename'),
          onTap: () { Navigator.pop(ctx); _rename(context, path); },
        ),
        ListTile(
          leading: const Icon(Icons.delete_outline_rounded),
          title: const Text('Move to trash'),
          onTap: () { Navigator.pop(ctx); library.deleteFolder(path); },
        ),
      ]),
    ),
  );
}

Future<void> _rename(BuildContext context, String path) async {
  final ctl = TextEditingController(text: path);
  final name = await showDialog<String>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: const Text('Rename collection'),
      content: TextField(controller: ctl, autofocus: true),
      actions: [
        TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
        TextButton(onPressed: () => Navigator.pop(ctx, ctl.text.trim()), child: const Text('Rename')),
      ],
    ),
  );
  if (name != null && name.isNotEmpty && name != path) await library.renameFolder(path, name);
}

class CollectionsScreen extends StatelessWidget {
  const CollectionsScreen({super.key, required this.onOpen});
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    final scheme = ShadTheme.of(context).colorScheme;
    return ListenableBuilder(
      listenable: library,
      builder: (context, _) {
        final folders = library.folders;
        return SafeArea(
          child: CustomScrollView(slivers: [
            SliverPadding(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 12),
              sliver: SliverToBoxAdapter(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('Collections', style: GoogleFonts.geist(fontSize: 24, fontWeight: FontWeight.w500, letterSpacing: -.6, color: scheme.foreground)),
                  const SizedBox(height: 2),
                  Text('${folders.length} collections', style: GoogleFonts.geist(fontSize: 13, color: scheme.mutedForeground)),
                ]),
              ),
            ),
            if (folders.isEmpty)
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.all(40),
                  child: Text('Folders from your browser bookmarks appear here after the first sync.',
                      textAlign: TextAlign.center, style: GoogleFonts.geist(color: scheme.mutedForeground)),
                ),
              )
            else
              SliverPadding(
                padding: const EdgeInsets.fromLTRB(16, 4, 16, 130),
                sliver: SliverGrid.builder(
                  gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
                    maxCrossAxisExtent: 200, mainAxisSpacing: 18, crossAxisSpacing: 14, childAspectRatio: 1.15),
                  itemCount: folders.length,
                  itemBuilder: (_, i) {
                    final e = folders.entries.elementAt(i);
                    return FolderTile(
                      name: e.key,
                      count: e.value,
                      onTap: () { library.folder.value = e.key; onOpen(); },
                      onLongPress: () => _actions(context, e.key),
                    );
                  },
                ),
              ),
          ]),
        );
      },
    );
  }
}
