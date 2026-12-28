import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../../core/core.dart';
import '../authentication/auth.dart';

class ProfilePhoto {
  const ProfilePhoto(this.bytes, this.mimeType, this.filename);
  final Uint8List bytes;
  final String mimeType;
  final String filename;
}

class CustomerAvatar extends StatelessWidget {
  const CustomerAvatar({
    required this.initials,
    this.photoUrl,
    this.radius = 34,
    super.key,
  });
  final String initials;
  final String? photoUrl;
  final double radius;

  @override
  Widget build(BuildContext context) => CircleAvatar(
    radius: radius,
    backgroundColor: const Color(0xFFE6F2FF),
    child: ClipOval(
      child: SizedBox.square(
        dimension: radius * 2,
        child: photoUrl == null
            ? _initials()
            : Image.network(
                photoUrl!,
                fit: BoxFit.cover,
                errorBuilder: (_, error, stack) => _initials(),
                loadingBuilder: (_, child, progress) =>
                    progress == null ? child : _initials(),
              ),
      ),
    ),
  );

  Widget _initials() => Center(
    child: Text(
      initials,
      style: TextStyle(
        fontSize: radius * .7,
        fontWeight: FontWeight.w700,
        color: const Color(0xFF191C4B),
      ),
    ),
  );
}

abstract interface class ProfilePhotoPicker {
  Future<ProfilePhoto?> pick();
  Future<ProfilePhoto?> recover();
}

class GalleryProfilePhotoPicker implements ProfilePhotoPicker {
  final _picker = ImagePicker();

  Future<ProfilePhoto> _read(XFile file) async {
    if (await file.length() > 3 * 1024 * 1024) {
      throw const ApiException(
        ApiErrorKind.validation,
        'Choose a photo smaller than 3 MB.',
      );
    }
    final bytes = await file.readAsBytes();
    final png =
        bytes.length > 8 &&
        bytes[0] == 137 &&
        bytes[1] == 80 &&
        bytes[2] == 78 &&
        bytes[3] == 71;
    final jpeg =
        bytes.length > 3 &&
        bytes[0] == 255 &&
        bytes[1] == 216 &&
        bytes[2] == 255;
    final webp =
        bytes.length > 12 &&
        String.fromCharCodes(bytes.sublist(0, 4)) == 'RIFF' &&
        String.fromCharCodes(bytes.sublist(8, 12)) == 'WEBP';
    if (!png && !jpeg && !webp) {
      throw const ApiException(
        ApiErrorKind.validation,
        'Choose a JPG, PNG, or WebP photo.',
      );
    }
    final extension = png
        ? 'png'
        : jpeg
        ? 'jpg'
        : 'webp';
    return ProfilePhoto(
      bytes,
      png
          ? 'image/png'
          : jpeg
          ? 'image/jpeg'
          : 'image/webp',
      'profile.$extension',
    );
  }

  @override
  Future<ProfilePhoto?> pick() async {
    final file = await _picker.pickImage(
      source: ImageSource.gallery,
      maxWidth: 1024,
      maxHeight: 1024,
      imageQuality: 85,
    );
    return file == null ? null : _read(file);
  }

  @override
  Future<ProfilePhoto?> recover() async {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) return null;
    final response = await _picker.retrieveLostData();
    if (response.exception != null) throw response.exception!;
    if (response.files?.isNotEmpty != true) return null;
    return _read(response.files!.first);
  }
}

abstract interface class ProfilePhotoRepository {
  Future<Customer> upload(ProfilePhoto photo);
}

class ApiProfilePhotoRepository implements ProfilePhotoRepository {
  ApiProfilePhotoRepository(this.api);
  final ApiClient api;

  @override
  Future<Customer> upload(ProfilePhoto photo) async => Customer.fromJson(
    await api.post(
      '/me/profile/photo',
      auth: true,
      body: FormData.fromMap({
        'image': MultipartFile.fromBytes(
          photo.bytes,
          filename: photo.filename,
          contentType: DioMediaType.parse(photo.mimeType),
        ),
      }),
    ),
  );
}
