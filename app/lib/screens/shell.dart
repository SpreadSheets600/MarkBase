import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:shadcn_ui/shadcn_ui.dart';

import '../api.dart';
import '../library.dart';
import '../theme.dart';
import '../widgets.dart';
import 'collections_screen.dart';
import 'history_screen.dart';
import 'library_screen.dart';
import 'notes_screen.dart';
import 'settings_screen.dart';
import 'today_screen.dart';

class Shell extends StatefulWidget {
  const Shell({super.key});

  @override
  State<Shell> createState() => _ShellState();
}

class _ShellState extends State<Shell> {
  int _tab = 0;

  @override
  void initState() {
    super.initState();
    MarkBaseApi.authChanged.addListener(library.refresh);
  }

  @override
  void dispose() {
    MarkBaseApi.authChanged.removeListener(library.refresh);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final scheme = ShadTheme.of(context).colorScheme;
    final c = MarkBaseTheme.of(context);
    final tabs = <(IconData, IconData, String)>[
      (Icons.bookmark_border_rounded, Icons.bookmark_rounded, 'Bookmarks'),
      (Icons.folder_outlined, Icons.folder_rounded, 'Collections'),
      (Icons.wb_sunny_outlined, Icons.wb_sunny_rounded, 'Today'),
      (Icons.sticky_note_2_outlined, Icons.sticky_note_2_rounded, 'Notes'),
      (Icons.history_rounded, Icons.history_rounded, 'History'),
      (Icons.settings_outlined, Icons.settings_rounded, 'Settings'),
    ];
    return Scaffold(
      backgroundColor: scheme.background,
      extendBody: true,
      body: Stack(children: [
        IndexedStack(index: _tab, children: [
          const LibraryScreen(),
          CollectionsScreen(onOpen: () => setState(() => _tab = 0)),
          const TodayScreen(),
          const NotesScreen(),
          const HistoryScreen(),
          const SettingsScreen(embedded: true),
        ]),
        Positioned(
          left: 0, right: 0, bottom: 0,
          child: IgnorePointer(
            ignoring: false,
            child: Container(
              padding: EdgeInsets.fromLTRB(0, 28, 0, 14 + MediaQuery.of(context).padding.bottom),
              decoration: BoxDecoration(
                gradient: LinearGradient(begin: Alignment.bottomCenter, end: Alignment.topCenter, colors: [scheme.background, scheme.background.withValues(alpha: 0)], stops: const [.4, 1]),
              ),
              child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                Container(
                  padding: const EdgeInsets.all(5),
                  decoration: BoxDecoration(
                    color: c.card,
                    borderRadius: BorderRadius.circular(40),
                    border: Border.all(color: c.input),
                  ),
                  child: Row(children: [
                    for (final (i, t) in tabs.indexed)
                      GestureDetector(
                        behavior: HitTestBehavior.opaque,
                        onTap: () { HapticFeedback.selectionClick(); setState(() => _tab = i); },
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 180),
                          width: 42, height: 42,
                          decoration: BoxDecoration(color: _tab == i ? c.muted : Colors.transparent, borderRadius: BorderRadius.circular(30)),
                          child: Icon(_tab == i ? t.$2 : t.$1, size: 21, color: _tab == i ? scheme.foreground : scheme.mutedForeground),
                        ),
                      ),
                  ]),
                ),
                const SizedBox(width: 10),
                GestureDetector(
                  onTap: () => showAddSheet(context),
                  child: Container(
                    width: 54, height: 54,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: scheme.primary,
                    ),
                    child: Icon(Icons.add_rounded, color: scheme.primaryForeground, size: 26),
                  ),
                ),
              ]),
            ),
          ),
        ),
        ListenableBuilder(
          listenable: library,
          builder: (context, _) => library.selecting
              ? Positioned(
                  left: 12, right: 12, bottom: 14 + MediaQuery.of(context).padding.bottom,
                  child: const SelectionBar(),
                )
              : const SizedBox.shrink(),
        ),
      ]),
    );
  }
}
