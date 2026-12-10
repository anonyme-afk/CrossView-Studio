import 'package:flutter/material.dart';

import 'app.dart';

/// Entry point of CrossShop, the demo app bundled with CrossView Studio.
///
/// Run it with:  flutter run
/// Preview iOS in CrossView Studio uses:  flutter run -d web-server
void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const CrossShopApp());
}
