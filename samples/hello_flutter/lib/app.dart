import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';

import 'screens/home_screen.dart';
import 'theme/app_theme.dart';

/// Root widget. On iOS we use the Cupertino chrome, on Android Material.
class CrossShopApp extends StatelessWidget {
  const CrossShopApp({super.key});

  @override
  Widget build(BuildContext context) {
    final platform = Theme.of(context).platform;
    final isIos = platform == TargetPlatform.iOS || platform == TargetPlatform.macOS;

    return MaterialApp(
      title: 'CrossShop',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.materialLight,
      home: isIos
          ? const CupertinoPageScaffold(child: HomeScreen())
          : const HomeScreen(),
    );
  }
}
