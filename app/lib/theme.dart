import 'package:material_ui/material_ui.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shadcn_ui/shadcn_ui.dart';

import 'tokens.dart';

/// MarkBase visual language: graphite surfaces, one amber accent, hairline borders.
/// Values come from design/tokens.json (see DESIGN.md), the same source as the dashboard.
abstract final class MarkBaseTheme {
  static ShadColorScheme _scheme(MarkBaseColors c) => ShadColorScheme(
        background: c.bg,
        foreground: c.fg,
        card: c.surface,
        cardForeground: c.fg,
        popover: c.surface,
        popoverForeground: c.fg,
        primary: c.accent,
        primaryForeground: c.onAccent,
        secondary: c.elevated,
        secondaryForeground: c.fg,
        muted: c.elevated,
        mutedForeground: c.muted,
        accent: c.elevated,
        accentForeground: c.fg,
        destructive: c.danger,
        destructiveForeground: c.fg,
        border: c.line,
        input: c.lineStrong,
        ring: c.accent,
        selection: c.accent.withValues(alpha: .35),
      );

  static final lightScheme = _scheme(MarkBaseColors.light);
  static final darkScheme = _scheme(MarkBaseColors.dark);

  /// Tokens the shadcn scheme has no slot for (panel, elevated, subtle, line).
  static MarkBaseColors of(BuildContext context) =>
      isDark(context) ? MarkBaseColors.dark : MarkBaseColors.light;

  static ShadThemeData _theme(Brightness brightness, MarkBaseColors c) => ShadThemeData(
        brightness: brightness,
        colorScheme: brightness == Brightness.dark ? darkScheme : lightScheme,
        radius: const BorderRadius.all(Radius.circular(10)),
        textTheme: ShadTextTheme.fromGoogleFont(GoogleFonts.geist),
        primaryButtonTheme: const ShadButtonTheme(height: 44),
        outlineButtonTheme: ShadButtonTheme(height: 40, backgroundColor: c.surface, hoverBackgroundColor: c.elevated),
        cardTheme: const ShadCardTheme(padding: EdgeInsets.all(14)),
        inputTheme: const ShadInputTheme(padding: EdgeInsets.symmetric(horizontal: 14)),
      );

  static ShadThemeData light() => _theme(Brightness.light, MarkBaseColors.light);
  static ShadThemeData dark() => _theme(Brightness.dark, MarkBaseColors.dark);

  /// Material fallback theme, so RefreshIndicator / InkWell match the shell.
  static ThemeData material(Brightness brightness) {
    final c = brightness == Brightness.dark ? MarkBaseColors.dark : MarkBaseColors.light;
    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      colorScheme: ColorScheme.fromSeed(seedColor: c.accent, brightness: brightness),
      scaffoldBackgroundColor: c.bg,
      fontFamily: GoogleFonts.geist().fontFamily,
    );
  }

  static bool isDark(BuildContext context) =>
      ShadTheme.of(context).brightness == Brightness.dark;
}
