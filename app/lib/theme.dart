import 'package:material_ui/material_ui.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shadcn_ui/shadcn_ui.dart';

import 'tokens.dart';

abstract final class MarkBaseTheme {
  static ShadColorScheme _scheme(MarkBaseColors c) => ShadColorScheme(
        background: c.background,
        foreground: c.foreground,
        card: c.card,
        cardForeground: c.foreground,
        popover: c.card,
        popoverForeground: c.foreground,
        primary: c.primary,
        primaryForeground: c.primaryForeground,
        secondary: c.muted,
        secondaryForeground: c.foreground,
        muted: c.muted,
        mutedForeground: c.mutedForeground,
        accent: c.muted,
        accentForeground: c.foreground,
        destructive: c.destructive,
        destructiveForeground: c.foreground,
        border: c.border,
        input: c.input,
        ring: c.ring,
        selection: c.primary.withValues(alpha: .35),
      );

  static final lightScheme = _scheme(MarkBaseColors.light);
  static final darkScheme = _scheme(MarkBaseColors.dark);

  static MarkBaseColors of(BuildContext context) =>
      isDark(context) ? MarkBaseColors.dark : MarkBaseColors.light;

  static ShadThemeData _theme(Brightness brightness, MarkBaseColors c) => ShadThemeData(
        brightness: brightness,
        colorScheme: brightness == Brightness.dark ? darkScheme : lightScheme,
        radius: const BorderRadius.all(Radius.circular(10)),
        textTheme: ShadTextTheme.fromGoogleFont(GoogleFonts.geist),
        primaryButtonTheme: const ShadButtonTheme(height: 44),
        outlineButtonTheme: ShadButtonTheme(height: 40, backgroundColor: c.card, hoverBackgroundColor: c.muted),
        cardTheme: const ShadCardTheme(padding: EdgeInsets.all(14)),
        inputTheme: const ShadInputTheme(padding: EdgeInsets.symmetric(horizontal: 14)),
      );

  static ShadThemeData light() => _theme(Brightness.light, MarkBaseColors.light);
  static ShadThemeData dark() => _theme(Brightness.dark, MarkBaseColors.dark);

  static ThemeData material(Brightness brightness) {
    final c = brightness == Brightness.dark ? MarkBaseColors.dark : MarkBaseColors.light;
    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      colorScheme: ColorScheme.fromSeed(seedColor: c.primary, brightness: brightness),
      scaffoldBackgroundColor: c.background,
      fontFamily: GoogleFonts.geist().fontFamily,
    );
  }

  static bool isDark(BuildContext context) =>
      ShadTheme.of(context).brightness == Brightness.dark;
}
