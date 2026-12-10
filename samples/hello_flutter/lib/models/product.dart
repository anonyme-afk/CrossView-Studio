import 'package:flutter/material.dart';

/// Simple immutable product model used by the catalog.
class Product {
  const Product({
    required this.id,
    required this.name,
    required this.price,
    required this.color,
  });

  final int id;
  final String name;
  final double price;
  final Color color;

  String get formattedPrice => '${price.toStringAsFixed(2)} €';

  static const List<Product> demo = [
    Product(id: 1, name: 'Casque Studio', price: 129.90, color: Color(0xFF22B8CF)),
    Product(id: 2, name: 'Enceinte Mini', price: 69.00, color: Color(0xFFE8B14C)),
    Product(id: 3, name: 'Lampe Nord', price: 44.50, color: Color(0xFF57CC99)),
    Product(id: 4, name: 'Clavier Slim', price: 89.00, color: Color(0xFFF47174)),
  ];
}
