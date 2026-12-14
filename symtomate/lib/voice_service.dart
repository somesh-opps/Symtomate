import 'package:material_ui/material_ui.dart';
import 'package:record/record.dart';
import 'package:path_provider/path_provider.dart';
import 'api_service.dart';

class VoiceService {
  static final VoiceService _instance = VoiceService._internal();
  final AudioRecorder _recorder = AudioRecorder();
  bool _isRecording = false;
  String? _recordingPath;

  VoiceService._internal();

  factory VoiceService() {
    return _instance;
  }

  bool get isRecording => _isRecording;
  String? get recordingPath => _recordingPath;

  Future<bool> requestMicrophonePermission() async {
    try {
      final hasPermission = await _recorder.hasPermission();
      return hasPermission;
    } catch (e) {
      debugPrint('Error requesting microphone permission: $e');
      return false;
    }
  }

  Future<void> startRecording() async {
    try {
      final hasPermission = await requestMicrophonePermission();
      if (!hasPermission) {
        throw Exception('Microphone permission denied');
      }

      final tempDir = await getTemporaryDirectory();
      final timestamp = DateTime.now().millisecondsSinceEpoch;
      final path = '${tempDir.path}/voice_record_$timestamp.m4a';
      
      await _recorder.start(
        RecordConfig(
          encoder: AudioEncoder.aacLc,
          bitRate: 128000,
          sampleRate: 16000,
        ),
        path: path,
      );
      
      _recordingPath = path;
      _isRecording = true;
      debugPrint('Recording started at: $path');
    } catch (e) {
      debugPrint('Error starting recording: $e');
      _isRecording = false;
      rethrow;
    }
  }

  Future<String?> stopRecording() async {
    try {
      final path = await _recorder.stop();
      _isRecording = false;
      _recordingPath = null;
      debugPrint('Recording stopped. File saved at: $path');
      return path;
    } catch (e) {
      debugPrint('Error stopping recording: $e');
      _isRecording = false;
      rethrow;
    }
  }

  Future<String> transcribeAudio(String filePath) async {
    try {
      final response = await ApiService.transcribeAudio(filePath: filePath);
      if (response.success) {
        final transcript = response.data['text'] ?? '';
        debugPrint('Transcription successful: $transcript');
        return transcript;
      } else {
        throw Exception(response.message);
      }
    } catch (e) {
      debugPrint('Error transcribing audio: $e');
      rethrow;
    }
  }

  Future<void> dispose() async {
    if (_isRecording) {
      await stopRecording();
    }
    await _recorder.dispose();
  }
}
