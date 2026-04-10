import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

class ApiResponse {
  final bool success;
  final String message;
  final Map<String, dynamic> data;

  const ApiResponse({
    required this.success,
    required this.message,
    this.data = const <String, dynamic>{},
  });
}

class ApiService {
  static const String _configuredBaseUrl = String.fromEnvironment(
    'BACKEND_URL',
    defaultValue: '',
  );

  static const String _androidHostMachineUrl = 'http://192.168.29.143:5000';

  static List<String> get _baseUrls {
    if (_configuredBaseUrl.trim().isNotEmpty) {
      return <String>[_configuredBaseUrl.trim()];
    }

    if (kIsWeb) {
      return <String>['http://localhost:5000'];
    }

    switch (defaultTargetPlatform) {
      case TargetPlatform.android:
        return <String>[
          // Android emulator host bridge.
          'http://10.0.2.2:5000',
          // Physical Android device over same Wi-Fi.
          _androidHostMachineUrl,
        ];
      case TargetPlatform.iOS:
      case TargetPlatform.macOS:
      case TargetPlatform.windows:
      case TargetPlatform.linux:
      case TargetPlatform.fuchsia:
        return <String>['http://127.0.0.1:5000'];
    }
  }

  static Future<ApiResponse> signup({
    required String name,
    required String email,
    required String password,
    required String confirmPassword,
  }) {
    return _post(
      '/api/auth/signup',
      <String, dynamic>{
        'name': name,
        'email': email,
        'password': password,
        'confirm_password': confirmPassword,
      },
    );
  }

  static Future<ApiResponse> login({
    required String email,
    required String password,
  }) {
    return _post(
      '/api/auth/login',
      <String, dynamic>{
        'email': email,
        'password': password,
      },
    );
  }

  static Future<ApiResponse> forgotPassword({
    required String email,
  }) {
    return _post(
      '/api/auth/forgot-password',
      <String, dynamic>{
        'email': email,
      },
    );
  }

  static Future<ApiResponse> getChatHistory({
    required String userId,
    int limit = 20,
  }) {
    return _post(
      '/api/chat/history',
      <String, dynamic>{
        'user_id': userId,
        'limit': limit,
      },
    );
  }

  static Future<ApiResponse> getChatSession({
    required String userId,
    required String sessionId,
  }) {
    return _post(
      '/api/chat/session',
      <String, dynamic>{
        'user_id': userId,
        'session_id': sessionId,
      },
    );
  }

  static Future<ApiResponse> deleteChatSession({
    required String userId,
    required String sessionId,
  }) {
    return _post(
      '/api/chat/session/delete',
      <String, dynamic>{
        'user_id': userId,
        'session_id': sessionId,
      },
    );
  }

  static Future<ApiResponse> sendChatMessage({
    required String userId,
    required String sessionId,
    required String text,
    required String role,
  }) {
    return _post(
      '/api/chat/message',
      <String, dynamic>{
        'user_id': userId,
        'session_id': sessionId,
        'text': text,
        'role': role,
      },
    );
  }

  static Future<ApiResponse> generateReply({
    required String message,
  }) {
    return _post(
      '/chat',
      <String, dynamic>{
        'message': message,
      },
    );
  }

  static Future<ApiResponse> _post(
    String path,
    Map<String, dynamic> body,
  ) async {
    final triedUrls = <String>[];

    for (final baseUrl in _baseUrls) {
      triedUrls.add(baseUrl);
      try {
        final uri = Uri.parse('$baseUrl$path');
        final response = await http
            .post(
              uri,
              headers: const <String, String>{
                'Content-Type': 'application/json',
              },
              body: jsonEncode(body),
            )
            .timeout(const Duration(seconds: 7));

        final decoded = _decodeJson(response.body);
        final success = decoded['success'] == true;
        final message = (decoded['message'] ?? '').toString().trim();

        return ApiResponse(
          success: success,
          message: message.isEmpty
              ? (success ? 'Request successful' : 'Request failed')
              : message,
          data: decoded,
        );
      } catch (_) {
        continue;
      }
    }

    return ApiResponse(
      success: false,
      message:
          'Unable to connect to backend. Tried: ${triedUrls.join(', ')}. '
          'Set BACKEND_URL via --dart-define if needed.',
    );
  }

  static Map<String, dynamic> _decodeJson(String body) {
    if (body.trim().isEmpty) {
      return <String, dynamic>{};
    }
    final decoded = jsonDecode(body);
    if (decoded is Map<String, dynamic>) {
      return decoded;
    }
    return <String, dynamic>{};
  }
}
