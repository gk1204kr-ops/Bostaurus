import 'dart:typed_data';

import 'package:bostaurus_mobile/app.dart';
import 'package:bostaurus_mobile/core/core.dart';
import 'package:bostaurus_mobile/features/account/profile_photo.dart';
import 'package:bostaurus_mobile/features/authentication/auth.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fakes.dart';

class _Picker implements ProfilePhotoPicker {
  ProfilePhoto? photo = ProfilePhoto(
    Uint8List.fromList([137, 80, 78, 71]),
    'image/png',
    'profile.png',
  );
  @override
  Future<ProfilePhoto?> pick() async => photo;
  @override
  Future<ProfilePhoto?> recover() async => null;
}

class _Account extends FakeAccountRepository {
  Customer current = const Customer(
    id: 'c1',
    fullName: 'Sample Customer',
    email: 'customer@example.test',
  );
  @override
  Future<Customer> profile() async => current;
}

class _Photos implements ProfilePhotoRepository {
  _Photos(this.account);
  final _Account account;
  int uploads = 0;
  @override
  Future<Customer> upload(ProfilePhoto photo) async {
    uploads++;
    account.current = const Customer(
      id: 'c1',
      fullName: 'Sample Customer',
      photoUrl: 'https://images.invalid/customer.png',
    );
    return account.current;
  }
}

void main() {
  testWidgets(
    'customer selects a photo, uploads it, and refreshes the avatar',
    (tester) async {
      final auth = FakeAuthRepository()..session = true;
      final account = _Account();
      final picker = _Picker();
      final photos = _Photos(account);
      final container = ProviderContainer(
        overrides: [
          tokenStoreProvider.overrideWithValue(MemoryTokenStore()),
          authRepositoryProvider.overrideWithValue(auth),
          accountRepositoryProvider.overrideWithValue(account),
          catalogueRepositoryProvider.overrideWithValue(
            FakeCatalogueRepository(),
          ),
          profilePhotoPickerProvider.overrideWithValue(picker),
          profilePhotoRepositoryProvider.overrideWithValue(photos),
        ],
      );
      addTearDown(container.dispose);
      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: const BostaurusApp(),
        ),
      );
      await tester.pumpAndSettle();
      container.read(routerProvider).go('/profile');
      await tester.pumpAndSettle();
      expect(find.text('Change photo'), findsOneWidget);
      picker.photo = null;
      await tester.tap(find.text('Change photo'));
      await tester.pumpAndSettle();
      expect(photos.uploads, 0, reason: 'Cancel must not upload');
      picker.photo = ProfilePhoto(
        Uint8List.fromList([137, 80, 78, 71]),
        'image/png',
        'profile.png',
      );
      await tester.tap(find.text('Change photo'));
      await tester.pumpAndSettle();
      expect(photos.uploads, 1);
      expect(
        container.read(authControllerProvider).customer?.photoUrl,
        'https://images.invalid/customer.png',
      );
      expect(find.text('Profile photo updated.'), findsOneWidget);
      expect(tester.takeException(), isNull);
    },
  );

  test('multipart upload is rebuilt when a customer token refreshes', () async {
    final store = MemoryTokenStore()
      ..session = const TokenSession('old', 'refresh');
    final dio = Dio(BaseOptions(baseUrl: 'https://test.invalid/api/v1'));
    final bodies = <FormData>[];
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          if (options.path == '/auth/mobile/refresh' ||
              options.path == '/auth/customer/refresh') {
            handler.resolve(
              Response(
                requestOptions: options,
                statusCode: 200,
                data: {
                  'success': true,
                  'data': {'accessToken': 'new', 'refreshToken': 'new-refresh'},
                },
              ),
            );
            return;
          }
          final body = options.data as FormData;
          bodies.add(body);
          expect(body.files.single.key, 'image');
          expect(body.isFinalized, false);
          await body.finalize().drain<void>();
          if (bodies.length == 1) {
            handler.reject(
              DioException(
                requestOptions: options,
                response: Response(
                  requestOptions: options,
                  statusCode: 401,
                  data: {
                    'success': false,
                    'error': {
                      'code': 'AUTHENTICATION_REQUIRED',
                      'message': 'Sign in',
                    },
                  },
                ),
              ),
            );
          } else {
            expect(options.headers['Authorization'], 'Bearer new');
            handler.resolve(
              Response(
                requestOptions: options,
                statusCode: 200,
                data: {
                  'success': true,
                  'data': {
                    'id': 'c1',
                    'photoUrl': 'https://images.invalid/avatar.png',
                  },
                },
              ),
            );
          }
        },
      ),
    );
    final repository = ApiProfilePhotoRepository(
      ApiClient(baseUrl: 'https://test.invalid', tokenStore: store, dio: dio),
    );
    final updated = await repository.upload(
      ProfilePhoto(
        Uint8List.fromList([137, 80, 78, 71]),
        'image/png',
        'profile.png',
      ),
    );
    expect(updated.photoUrl, 'https://images.invalid/avatar.png');
    expect(bodies.length, 2);
    expect(identical(bodies.first, bodies.last), false);
  });
}
