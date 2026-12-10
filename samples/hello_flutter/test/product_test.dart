import 'package:flutter_test/flutter_test.dart';

import 'package:cross_shop/models/product.dart';

void main() {
  test('product price formatting', () {
    const product = Product(id: 1, name: 'Test', price: 12.5, color: Color(0xFF000000));
    expect(product.formattedPrice, '12.50 €');
  });
}
