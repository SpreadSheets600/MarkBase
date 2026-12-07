import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

const _themeKey = 'mb_theme_mode';

class ThemeController extends ValueNotifier<ThemeMode> {
  ThemeController([super.value = ThemeMode.system]);

  Future<void> hydrate() async {
    value = _decode((await SharedPreferences.getInstance()).getString(_themeKey));
  }

  Future<void> select(ThemeMode mode) async {
    value = mode;
    await (await SharedPreferences.getInstance()).setString(_themeKey, _encode(mode));
  }

  Future<void> toggle(Brightness current) =>
      select(current == Brightness.dark ? ThemeMode.light : ThemeMode.dark);

  static ThemeMode _decode(String? raw) => switch (raw) {
        'light' => ThemeMode.light,
        'dark' => ThemeMode.dark,
        'system' => ThemeMode.system,
        _ => ThemeMode.dark,
      };

  static String _encode(ThemeMode mode) => switch (mode) {
        ThemeMode.light => 'light',
        ThemeMode.dark => 'dark',
        ThemeMode.system => 'system',
      };
}

final themeController = ThemeController(ThemeMode.dark);
