import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shadcn_ui/shadcn_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import 'api.dart';
import 'library.dart';
import 'theme.dart';
import 'tokens.dart';

String shortFolder(String p) => p.split(' / ').last;

/// Thumbnail with a graceful fallback (favicon + host on an elevated surface).
class Thumb extends StatelessWidget {
  const Thumb(this.b, {super.key, this.radius = 8});
  final Bookmark b;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final c = MarkBaseTheme.of(context);
    final fallback = Container(
      color: c.elevated,
      alignment: Alignment.center,
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(6),
          child: Image.network(MarkBaseApi.faviconFor(b.host), width: 30, height: 30,
              errorBuilder: (_, _, _) => Icon(Icons.language_rounded, size: 26, color: c.subtle)),
        ),
        const SizedBox(height: 8),
        Text(b.host, style: GoogleFonts.geistMono(fontSize: 11, color: c.subtle)),
      ]),
    );
    return ClipRRect(
      borderRadius: BorderRadius.circular(radius),
      child: b.image.isEmpty
          ? fallback
          : Image.network(b.image, fit: BoxFit.cover, width: double.infinity, height: double.infinity,
              loadingBuilder: (_, child, p) => p == null ? child : ColoredBox(color: c.elevated),
              errorBuilder: (_, _, _) => fallback),
    );
  }
}

class BookmarkCard extends StatelessWidget {
  const BookmarkCard({super.key, required this.bookmark});
  final Bookmark bookmark;

  Future<void> _open() => launchUrl(Uri.parse(bookmark.url), mode: LaunchMode.externalApplication);

  void _menu(BuildContext context) {
    final scheme = ShadTheme.of(context).colorScheme;
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: scheme.card,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
      builder: (ctx) => SafeArea(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          const SizedBox(height: 8),
          Container(width: 36, height: 4, decoration: BoxDecoration(color: scheme.border, borderRadius: BorderRadius.circular(4))),
          ListTile(
            leading: const Icon(Icons.open_in_new_rounded),
            title: const Text('Open'),
            onTap: () { Navigator.pop(ctx); _open(); },
          ),
          ListTile(
            leading: const Icon(Icons.edit_outlined),
            title: const Text('Edit'),
            onTap: () { Navigator.pop(ctx); showAddSheet(context, edit: bookmark); },
          ),
          ListTile(
            leading: const Icon(Icons.drive_file_move_outlined),
            title: const Text('Move to…'),
            onTap: () { Navigator.pop(ctx); showMoveSheet(context, (folder) => library.move(bookmark, folder), current: bookmark.folder); },
          ),
          ListTile(
            leading: const Icon(Icons.copy_rounded),
            title: const Text('Copy link'),
            onTap: () { Clipboard.setData(ClipboardData(text: bookmark.url)); Navigator.pop(ctx); },
          ),
          ListTile(
            leading: Icon(Icons.delete_outline_rounded, color: scheme.destructive),
            title: Text('Move to trash', style: TextStyle(color: scheme.destructive)),
            onTap: () { Navigator.pop(ctx); library.trash(bookmark); },
          ),
          const SizedBox(height: 8),
        ]),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final scheme = ShadTheme.of(context).colorScheme;
    final b = bookmark;
    return ListenableBuilder(
      listenable: Listenable.merge([library, library.compact]),
      builder: (context, _) {
        final picked = library.selected.contains(b.id);
        final subtitle = b.snippet.isNotEmpty ? b.snippet : (b.folder.isEmpty ? b.host : '${b.host}  ·  ${shortFolder(b.folder)}');
        final text = Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(b.title.isNotEmpty ? b.title : b.host,
              maxLines: 1, overflow: TextOverflow.ellipsis,
              style: GoogleFonts.geist(fontSize: 14.5, fontWeight: FontWeight.w500, color: scheme.foreground)),
          const SizedBox(height: 2),
          Text(subtitle, maxLines: 1, overflow: TextOverflow.ellipsis, style: GoogleFonts.geist(fontSize: 11.5, color: scheme.mutedForeground)),
        ]);
        final more = IconButton(
          visualDensity: VisualDensity.compact,
          icon: Icon(Icons.more_horiz_rounded, color: scheme.mutedForeground),
          onPressed: () => _menu(context),
        );
        final body = library.compact.value
            ? Row(children: [
                SizedBox(width: 64, height: 64, child: ClipRRect(borderRadius: BorderRadius.circular(10), child: Thumb(b))),
                const SizedBox(width: 12),
                Expanded(child: text),
                more,
              ])
            : Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                AspectRatio(aspectRatio: 16 / 10, child: Thumb(b)),
                Padding(
                  padding: const EdgeInsets.fromLTRB(6, 10, 2, 4),
                  child: Row(children: [Expanded(child: text), more]),
                ),
              ]);
        return Container(
          decoration: BoxDecoration(
            color: scheme.card,
            borderRadius: BorderRadius.circular(MarkBaseRadius.card),
            border: Border.all(color: picked ? scheme.primary : scheme.border, width: picked ? 2 : 1),
          ),
          padding: const EdgeInsets.all(8),
          child: InkWell(
            borderRadius: BorderRadius.circular(14),
            onTap: library.selecting ? () => library.toggleSelected(b.id) : _open,
            onLongPress: () {
              HapticFeedback.mediumImpact();
              library.toggleSelected(b.id);
            },
            child: body,
          ),
        );
      },
    );
  }
}

/// Pick a collection, then call [onPick] with its full path.
void showMoveSheet(BuildContext context, Future<void> Function(String folder) onPick, {String current = ''}) {
  final scheme = ShadTheme.of(context).colorScheme;
  final names = library.folders.keys.toList();
  showModalBottomSheet<void>(
    context: context,
    backgroundColor: scheme.card,
    isScrollControlled: true,
    shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
    builder: (ctx) => SafeArea(
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: MediaQuery.of(ctx).size.height * .6),
        child: ListView(shrinkWrap: true, children: [
          for (final n in names)
            ListTile(
              leading: const Icon(Icons.folder_outlined),
              title: Text(shortFolder(n)),
              selected: n == current,
              onTap: () { Navigator.pop(ctx); onPick(n); },
            ),
        ]),
      ),
    ),
  );
}

/// Replaces the dock while bookmarks are selected.
class SelectionBar extends StatelessWidget {
  const SelectionBar({super.key});

  @override
  Widget build(BuildContext context) {
    final scheme = ShadTheme.of(context).colorScheme;
    final c = MarkBaseTheme.of(context);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(40), border: Border.all(color: c.lineStrong)),
      child: Row(children: [
        IconButton(tooltip: 'Cancel', icon: const Icon(Icons.close_rounded), onPressed: library.clearSelection),
        Expanded(child: Text('${library.selected.length} selected', style: GoogleFonts.geist(fontSize: 14, color: scheme.foreground))),
        IconButton(
          tooltip: 'Move',
          icon: const Icon(Icons.drive_file_move_outlined),
          onPressed: () => showMoveSheet(context, library.moveSelected),
        ),
        IconButton(
          tooltip: 'Move to trash',
          icon: Icon(Icons.delete_outline_rounded, color: scheme.destructive),
          onPressed: () {
            HapticFeedback.lightImpact();
            library.trashSelected();
          },
        ),
      ]),
    );
  }
}

/// Dark folder tile (same illustration as the web dashboard).
class FolderTile extends StatelessWidget {
  const FolderTile({super.key, required this.name, required this.count, required this.onTap, this.onLongPress});
  final String name;
  final int count;
  final VoidCallback onTap;
  final VoidCallback? onLongPress;

  @override
  Widget build(BuildContext context) {
    final scheme = ShadTheme.of(context).colorScheme;
    return InkWell(
      borderRadius: BorderRadius.circular(14),
      onTap: onTap,
      onLongPress: onLongPress,
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        AspectRatio(aspectRatio: 160 / 120, child: CustomPaint(painter: _FolderPainter(MarkBaseTheme.of(context)), size: Size.infinite)),
        const SizedBox(height: 4),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 4),
          child: Row(children: [
            Expanded(child: Text(shortFolder(name), maxLines: 1, overflow: TextOverflow.ellipsis,
                style: GoogleFonts.geist(fontSize: 13.5, fontWeight: FontWeight.w500, color: scheme.foreground))),
            Text('$count', style: GoogleFonts.geistMono(fontSize: 11, color: scheme.mutedForeground)),
          ]),
        ),
      ]),
    );
  }
}

class _FolderPainter extends CustomPainter {
  _FolderPainter(this.c);
  final MarkBaseColors c;

  @override
  void paint(Canvas canvas, Size size) {
    final sx = size.width / 160, sy = size.height / 120;
    canvas.scale(sx, sy);
    final back = Path()
      ..moveTo(10, 24)
      ..arcToPoint(const Offset(20, 14), radius: const Radius.circular(10))
      ..lineTo(58, 14)
      ..lineTo(70, 26)
      ..lineTo(140, 26)
      ..arcToPoint(const Offset(150, 36), radius: const Radius.circular(10))
      ..lineTo(150, 102)
      ..arcToPoint(const Offset(140, 112), radius: const Radius.circular(10))
      ..lineTo(20, 112)
      ..arcToPoint(const Offset(10, 102), radius: const Radius.circular(10))
      ..close();
    canvas.drawPath(back, Paint()..color = c.elevated);
    canvas.drawPath(back, Paint()..style = PaintingStyle.stroke..color = c.lineStrong);
    final front = RRect.fromRectAndRadius(const Rect.fromLTWH(10, 34, 140, 76), const Radius.circular(10));
    canvas.drawRRect(front, Paint()..color = c.surface);
    canvas.drawRRect(front, Paint()..style = PaintingStyle.stroke..color = c.lineStrong);
  }

  @override
  bool shouldRepaint(_FolderPainter old) => old.c != c;
}

/// Text field used everywhere (search, add sheet) - same look as the web inputs.
class MbField extends StatefulWidget {
  const MbField({super.key, required this.controller, required this.hint, this.icon, this.keyboardType, this.trailing, this.autofocus = false, this.onSubmitted});
  final TextEditingController controller;
  final String hint;
  final IconData? icon;
  final TextInputType? keyboardType;
  final Widget? trailing;
  final bool autofocus;
  final ValueChanged<String>? onSubmitted;

  @override
  State<MbField> createState() => _MbFieldState();
}

class _MbFieldState extends State<MbField> {
  final _focus = FocusNode();

  @override
  void initState() {
    super.initState();
    _focus.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _focus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final scheme = ShadTheme.of(context).colorScheme;
    final on = _focus.hasFocus;
    return AnimatedContainer(
      duration: const Duration(milliseconds: 150),
      height: 48,
      padding: const EdgeInsets.symmetric(horizontal: 14),
      decoration: BoxDecoration(
        color: scheme.card,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: on ? scheme.primary : scheme.input, width: on ? 1.4 : 1),
      ),
      child: Row(children: [
        if (widget.icon != null) ...[Icon(widget.icon, size: 19, color: scheme.mutedForeground), const SizedBox(width: 10)],
        Expanded(
          child: TextField(
            controller: widget.controller,
            focusNode: _focus,
            autofocus: widget.autofocus,
            keyboardType: widget.keyboardType,
            onSubmitted: widget.onSubmitted,
            cursorColor: scheme.primary,
            style: GoogleFonts.geist(fontSize: 14.5, color: scheme.foreground),
            decoration: InputDecoration.collapsed(hintText: widget.hint, hintStyle: GoogleFonts.geist(fontSize: 14.5, color: scheme.mutedForeground)),
          ),
        ),
        ?widget.trailing,
      ]),
    );
  }
}

/// "Save a link" sheet - used by the dock's + button and the Android share target.
Future<void> showAddSheet(BuildContext context, {String url = '', String title = '', Bookmark? edit}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: ShadTheme.of(context).colorScheme.card,
    showDragHandle: true,
    shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(26))),
    builder: (_) => _AddSheet(url: edit?.url ?? url, title: edit == null || edit.title == edit.url ? title : edit.title, edit: edit),
  );
}

class _AddSheet extends StatefulWidget {
  const _AddSheet({required this.url, required this.title, this.edit});
  final String url, title;
  final Bookmark? edit;

  @override
  State<_AddSheet> createState() => _AddSheetState();
}

class _AddSheetState extends State<_AddSheet> {
  late final _url = TextEditingController(text: widget.url);
  late final _title = TextEditingController(text: widget.title);
  final _custom = TextEditingController();
  late String _folder = widget.edit?.folder ?? 'Bookmarks bar';
  bool _creating = false, _busy = false;
  String? _err;

  @override
  void initState() {
    super.initState();
    if (widget.url.isEmpty && widget.edit == null) {
      // A copied link is the common case - offer it straight away.
      Clipboard.getData(Clipboard.kTextPlain).then((d) {
        final m = RegExp(r'^https?://\S+$').firstMatch((d?.text ?? '').trim());
        if (m != null && mounted && _url.text.isEmpty) setState(() => _url.text = m.group(0)!);
      });
    }
  }

  @override
  void dispose() {
    _url.dispose();
    _title.dispose();
    _custom.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final u = _url.text.trim();
    if (!RegExp(r'^https?://\S+\.\S+').hasMatch(u)) {
      setState(() => _err = 'Enter a valid link starting with http(s)://');
      return;
    }
    final folder = _creating && _custom.text.trim().isNotEmpty ? _custom.text.trim() : _folder;
    setState(() { _busy = true; _err = null; });
    try {
      final edit = widget.edit;
      if (edit == null) {
        await library.add(u, _title.text.trim(), folder);
      } else {
        await library.edit(edit, u, _title.text.trim(), folder);
      }
      if (mounted) Navigator.pop(context);
    } on ApiException catch (e) {
      setState(() { _busy = false; _err = e.message; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final scheme = ShadTheme.of(context).colorScheme;
    final folders = {'Bookmarks bar', _folder, ...library.folders.keys}.toList();

    Widget chip(String label, bool on, VoidCallback tap, {Color? dot, IconData? icon}) => GestureDetector(
          onTap: tap,
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 150),
            padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 9),
            decoration: BoxDecoration(
              color: on ? scheme.accent : Colors.transparent,
              borderRadius: BorderRadius.circular(11),
              border: Border.all(color: on ? scheme.primary.withValues(alpha: .6) : scheme.border),
            ),
            child: Row(mainAxisSize: MainAxisSize.min, children: [
              if (dot != null) ...[Container(width: 7, height: 7, decoration: BoxDecoration(color: dot, shape: BoxShape.circle)), const SizedBox(width: 8)],
              if (icon != null) ...[Icon(icon, size: 15, color: scheme.foreground), const SizedBox(width: 6)],
              Text(label, style: GoogleFonts.geist(fontSize: 13, fontWeight: FontWeight.w500, color: on ? scheme.foreground : scheme.mutedForeground)),
            ]),
          ),
        );

    return Padding(
      padding: EdgeInsets.fromLTRB(20, 0, 20, 20 + MediaQuery.of(context).viewInsets.bottom + MediaQuery.of(context).padding.bottom),
      child: SingleChildScrollView(
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(widget.edit == null ? 'New bookmark' : 'Edit bookmark', style: GoogleFonts.geist(fontSize: 22, fontWeight: FontWeight.w500, letterSpacing: -.5, color: scheme.foreground)),
          const SizedBox(height: 3),
          Text('Saved to your library and synced everywhere.', style: GoogleFonts.geist(fontSize: 13, color: scheme.mutedForeground)),
          const SizedBox(height: 20),
          MbField(controller: _url, hint: 'Paste a link', icon: Icons.link_rounded, keyboardType: TextInputType.url, autofocus: widget.url.isEmpty && widget.edit == null),
          const SizedBox(height: 10),
          MbField(controller: _title, hint: 'Title (optional)', icon: Icons.title_rounded),
          const SizedBox(height: 20),
          Text('Collection', style: GoogleFonts.geist(fontSize: 12, fontWeight: FontWeight.w500, color: scheme.mutedForeground)),
          const SizedBox(height: 10),
          SizedBox(
            height: 38,
            child: ListView(scrollDirection: Axis.horizontal, children: [
              for (final f in folders) Padding(
                padding: const EdgeInsets.only(right: 8),
                child: chip(shortFolder(f), !_creating && _folder == f, () => setState(() { _folder = f; _creating = false; })),
              ),
              chip('New', _creating, () => setState(() => _creating = true), icon: Icons.add_rounded),
            ]),
          ),
          if (_creating) ...[
            const SizedBox(height: 10),
            MbField(controller: _custom, hint: 'Collection name', icon: Icons.folder_outlined, autofocus: true),
          ],
          if (_err != null) Padding(padding: const EdgeInsets.only(top: 12), child: Text(_err!, style: GoogleFonts.geist(color: scheme.destructive, fontSize: 13))),
          const SizedBox(height: 22),
          SizedBox(
            width: double.infinity,
            height: 52,
            child: ShadButton(
              onPressed: _busy ? null : _save,
              child: _busy
                  ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2))
                  : Text(widget.edit == null ? 'Save bookmark' : 'Save changes', style: GoogleFonts.geist(fontSize: 15, fontWeight: FontWeight.w500)),
            ),
          ),
        ]),
      ),
    );
  }
}
