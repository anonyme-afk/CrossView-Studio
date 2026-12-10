import 'dart:io' show Platform;

import 'package:flutter/foundation.dart';

/// Platform helpers shared by the UI layer.
class PlatformInfo {
  static bool get isMobile => !kIsWeb && (Platform.isAndroid || Platform.isIOS);

  static String get label {
    if (kIsWeb) return 'web';
    if (Platform.isAndroid) return 'android';
    if (Platform.isIOS) return 'ios';
    return 'desktop';
  }
}
