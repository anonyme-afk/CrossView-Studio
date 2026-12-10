import 'package:flutter/material.dart';

/// Shared visual tokens. Kept in sync with the CrossView Studio accent color.
class AppTheme {
  static const seed = Color(0xFF22B8CF);

  static ThemeData get materialLight => ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(seedColor: seed),
        scaffoldBackgroundColor: const Color(0xFFF7F8FA),
        appBarTheme: const AppBarTheme(
          backgroundColor: Color(0xFFF7F8FA),
          surfaceTintColor: Colors.transparent,
          centerTitle: false,
        ),
      );
}
