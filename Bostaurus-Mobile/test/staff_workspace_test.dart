import 'package:bostaurus_mobile/core/core.dart';
import 'package:bostaurus_mobile/features/staff/staff.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fakes.dart';

void main() {
  test(
    'analytics uses the strict API query and renders nested metrics',
    () async {
      final dio = Dio();
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (options, handler) {
            expect(options.path, '/admin/analytics');
            expect(options.queryParameters, isEmpty);
            handler.resolve(
              Response<Object?>(
                requestOptions: options,
                statusCode: 200,
                data: {
                  'success': true,
                  'data': {
                    'commercial': {'bookings': 12},
                    'samples': {'received': 5},
                  },
                },
              ),
            );
          },
        ),
      );
      final repository = StaffRepository(
        ApiClient(
          baseUrl: 'https://test.invalid',
          tokenStore: MemoryTokenStore()
            ..session = const TokenSession('access', 'refresh'),
          dio: dio,
        ),
      );
      final result = await repository.workspace(moduleByKey('analytics')!);
      expect(
        result.items.map((item) => item['value']),
        containsAll(['12', '5']),
      );
    },
  );

  test('staff paginated queues request and retain subsequent pages', () async {
    final dio = Dio();
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) {
          expect(options.queryParameters['page'], 2);
          handler.resolve(
            Response<Object?>(
              requestOptions: options,
              statusCode: 200,
              data: {
                'success': true,
                'data': {
                  'items': [
                    {'id': 'b31', 'bookingNumber': 'B31'},
                  ],
                  'pagination': {'page': 2, 'pageSize': 30, 'total': 31},
                },
              },
            ),
          );
        },
      ),
    );
    final repository = StaffRepository(
      ApiClient(
        baseUrl: 'https://test.invalid',
        tokenStore: MemoryTokenStore()
          ..session = const TokenSession('access', 'refresh'),
        dio: dio,
      ),
    );
    final result = await repository.workspace(
      moduleByKey('bookings')!,
      page: 2,
    );
    expect(result.page, 2);
    expect(result.total, 31);
    expect(result.items.single['bookingNumber'], 'B31');
  });
}
