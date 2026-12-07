import 'package:material_ui/material_ui.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shadcn_ui/shadcn_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../api.dart';

class _Item {
  _Item(this.url, this.title, this.meta, [this.id]);
  final String url, title, meta;
  final String? id;
}

class TodayScreen extends StatefulWidget {
  const TodayScreen({super.key});

  @override
  State<TodayScreen> createState() => _TodayScreenState();
}

class _TodayScreenState extends State<TodayScreen> {
  final _api = MarkBaseApi();
  List<(String, List<_Item>)>? _sections;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final r = await _api.today();
      List<Map<String, dynamic>> list(String k) => (r[k] as List? ?? []).cast<Map<String, dynamic>>();
      _Item saved(Map<String, dynamic> j, String extra) {
        final b = Bookmark.fromJson(j);
        return _Item(b.url, b.title, '${b.host} · $extra', b.id);
      }
      final sections = [
        ('Reading queue', [for (final j in list('queue')) saved(j, '${(j['minutes'] as num?)?.toInt() ?? 1} min read')]),
        ('Saved a while ago', [for (final j in list('resurface')) saved(j, Bookmark.fromJson(j).folder.split(' / ').last)]),
        ('Recently read', [
          for (final p in list('recent').map(PageEntry.fromJson)) _Item(p.url, p.title, [p.host, ...p.devices].join(' · ')),
        ]),
      ].where((s) => s.$2.isNotEmpty).toList();
      if (mounted) setState(() { _sections = sections; _error = null; });
    } on ApiException catch (e) {
      if (mounted) setState(() { _error = e.message; _sections ??= []; });
    }
  }

  Future<void> _read(String id) async {
    final messenger = ScaffoldMessenger.of(context);
    try {
      await _api.markRead([id]);
      await _load();
    } on ApiException catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(e.message)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final scheme = ShadTheme.of(context).colorScheme;
    final sections = _sections;
    return SafeArea(
      child: RefreshIndicator.adaptive(
        onRefresh: _load,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 130),
          children: [
            Text('Today', style: GoogleFonts.geist(fontSize: 24, fontWeight: FontWeight.w500, letterSpacing: -.6, color: scheme.foreground)),
            const SizedBox(height: 2),
            Text('What to read next and what you forgot you saved', style: GoogleFonts.geist(fontSize: 13, color: scheme.mutedForeground)),
            const SizedBox(height: 8),
            if (sections == null)
              const Padding(padding: EdgeInsets.only(top: 60), child: Center(child: CircularProgressIndicator(strokeWidth: 2)))
            else if (sections.isEmpty)
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 50, 20, 0),
                child: Text(
                  _error ?? 'Nothing here yet. Share links to MarkBase and they queue up here with a reading time.',
                  textAlign: TextAlign.center,
                  style: GoogleFonts.geist(fontSize: 13.5, height: 1.5, color: scheme.mutedForeground),
                ),
              )
            else
              for (final (title, items) in sections) ...[
                Padding(
                  padding: const EdgeInsets.fromLTRB(4, 18, 0, 8),
                  child: Text(title, style: GoogleFonts.geist(fontSize: 12, fontWeight: FontWeight.w500, color: scheme.mutedForeground)),
                ),
                for (final i in items)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: InkWell(
                      borderRadius: BorderRadius.circular(16),
                      onTap: () => launchUrl(Uri.parse(i.url), mode: LaunchMode.externalApplication),
                      child: Container(
                        padding: const EdgeInsets.fromLTRB(12, 10, 4, 10),
                        decoration: BoxDecoration(color: scheme.card, borderRadius: BorderRadius.circular(16), border: Border.all(color: scheme.border)),
                        child: Row(children: [
                          ClipRRect(
                            borderRadius: BorderRadius.circular(8),
                            child: Image.network(MarkBaseApi.faviconFor(Uri.tryParse(i.url)?.host ?? ''), width: 24, height: 24,
                                errorBuilder: (_, _, _) => Icon(Icons.language_rounded, color: scheme.mutedForeground)),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                              Text(i.title.isEmpty ? i.url : i.title, maxLines: 1, overflow: TextOverflow.ellipsis,
                                  style: GoogleFonts.geist(fontSize: 14, fontWeight: FontWeight.w500, color: scheme.foreground)),
                              const SizedBox(height: 2),
                              Text(i.meta, maxLines: 1, overflow: TextOverflow.ellipsis,
                                  style: GoogleFonts.geist(fontSize: 12, color: scheme.mutedForeground)),
                            ]),
                          ),
                          if (i.id != null)
                            IconButton(
                              tooltip: 'Mark as read',
                              icon: Icon(Icons.check_rounded, color: scheme.mutedForeground),
                              onPressed: () => _read(i.id!),
                            ),
                        ]),
                      ),
                    ),
                  ),
              ],
          ],
        ),
      ),
    );
  }
}
