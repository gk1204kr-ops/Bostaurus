import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../app.dart';
import 'auth.dart';

class CustomerEmailCodeScreen extends ConsumerStatefulWidget {
  const CustomerEmailCodeScreen({this.resetPassword = false, super.key});
  final bool resetPassword;
  @override
  ConsumerState<CustomerEmailCodeScreen> createState() =>
      _CustomerEmailCodeScreenState();
}

class _CustomerEmailCodeScreenState
    extends ConsumerState<CustomerEmailCodeScreen> {
  final _form = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _code = TextEditingController();
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  Timer? _timer;
  String? _error;
  String? _notice;
  bool _done = false;
  bool _obscure = true;

  @override
  void initState() {
    super.initState();
    _email.text = ref.read(authControllerProvider).pendingEmail ?? '';
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted && !_done) setState(() {});
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    _email.dispose();
    _code.dispose();
    _password.dispose();
    _confirm.dispose();
    super.dispose();
  }

  String? _emailError(String? value) =>
      RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch((value ?? '').trim()) &&
          (value ?? '').trim().length <= 254
      ? null
      : 'Enter a valid customer email address.';
  int _remaining(DateTime? until) => until == null
      ? 0
      : ((until.difference(DateTime.now()).inMilliseconds / 1000).ceil()).clamp(
          0,
          600,
        );

  Future<void> _resend() async {
    final auth = ref.read(authControllerProvider);
    if (auth.busy || _remaining(auth.emailResendAt) > 0) return;
    final invalid = _emailError(_email.text);
    if (invalid != null) {
      setState(() => _error = invalid);
      return;
    }
    setState(() {
      _error = null;
      _notice = null;
    });
    auth.pendingEmail = _email.text.trim().toLowerCase();
    try {
      if (widget.resetPassword) {
        await auth.requestPasswordReset(auth.pendingEmail!);
      } else {
        await auth.resendVerification();
      }
      _code.clear();
      if (mounted) {
        setState(
          () => _notice =
              'If eligible, a code has been sent. Check your inbox and spam folder.',
        );
      }
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    }
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    final auth = ref.read(authControllerProvider);
    if (auth.busy) return;
    setState(() {
      _error = null;
      _notice = null;
    });
    auth.pendingEmail = _email.text.trim().toLowerCase();
    try {
      if (widget.resetPassword) {
        await auth.resetPassword(_code.text, _password.text);
      } else {
        await auth.verifyEmail(_code.text);
      }
      _code.clear();
      _password.clear();
      _confirm.clear();
      if (mounted) setState(() => _done = true);
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authControllerProvider);
    final cooldown = _remaining(auth.emailResendAt);
    final expiry = _remaining(auth.emailCodeExpiresAt);
    final deliveryFailed =
        !widget.resetPassword && auth.emailDelivery?.emailSent == false;
    return Scaffold(
      appBar: AppBar(
        title: Text(
          widget.resetPassword
              ? 'Reset customer password'
              : 'Verify customer email',
        ),
      ),
      body: PageFrame(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 480),
            child: _done
                ? StateMessage(
                    icon: widget.resetPassword
                        ? Icons.lock_reset_outlined
                        : Icons.verified_outlined,
                    title: widget.resetPassword
                        ? 'Password updated'
                        : 'Email verified',
                    message: widget.resetPassword
                        ? 'Previous sessions were signed out. Sign in with your new password. Unverified accounts still need email verification.'
                        : 'Your customer account is ready. Sign in with your email and password.',
                    action: 'Go to sign in',
                    onAction: () => context.go('/login'),
                  )
                : Form(
                    key: _form,
                    child: ListView(
                      shrinkWrap: true,
                      children: [
                        const Center(child: BostaurusLogo(size: 110)),
                        const SizedBox(height: 20),
                        Icon(
                          widget.resetPassword
                              ? Icons.lock_reset_outlined
                              : Icons.mark_email_read_outlined,
                          size: 44,
                          color: Theme.of(context).colorScheme.primary,
                        ),
                        const SizedBox(height: 16),
                        Text(
                          widget.resetPassword
                              ? 'Choose a new password'
                              : 'Check your inbox',
                          style: Theme.of(context).textTheme.headlineMedium,
                        ),
                        const SizedBox(height: 10),
                        Text(
                          widget.resetPassword
                              ? 'If eligible, a code has been sent. Check your inbox and spam folder. It expires after 10 minutes and can be used once.'
                              : 'Enter the six-digit code sent to your email. The code expires after 10 minutes and can be used once.',
                        ),
                        if (deliveryFailed)
                          Padding(
                            padding: const EdgeInsets.only(top: 12),
                            child: Text(
                              'Account created, but the verification email could not be sent. Retry sending or contact support.',
                              style: TextStyle(
                                color: Theme.of(context).colorScheme.error,
                              ),
                            ),
                          ),
                        const SizedBox(height: 22),
                        TextFormField(
                          controller: _email,
                          enabled: !auth.busy,
                          maxLength: 254,
                          keyboardType: TextInputType.emailAddress,
                          autofillHints: const [AutofillHints.email],
                          decoration: const InputDecoration(
                            labelText: 'Customer email',
                            prefixIcon: Icon(Icons.email_outlined),
                          ),
                          validator: _emailError,
                        ),
                        const SizedBox(height: 16),
                        TextFormField(
                          controller: _code,
                          enabled: !auth.busy,
                          keyboardType: TextInputType.number,
                          autofillHints: const [AutofillHints.oneTimeCode],
                          inputFormatters: [
                            FilteringTextInputFormatter.digitsOnly,
                            LengthLimitingTextInputFormatter(6),
                          ],
                          maxLength: 6,
                          decoration: const InputDecoration(
                            labelText: 'Six-digit email code',
                            prefixIcon: Icon(Icons.password_outlined),
                          ),
                          validator: (value) =>
                              RegExp(r'^[0-9]{6}$').hasMatch(value ?? '')
                              ? null
                              : 'Enter the six-digit code from your email.',
                        ),
                        if (auth.emailCodeExpiresAt != null)
                          Text(
                            expiry > 0
                                ? 'Code expires in ${expiry ~/ 60}:${(expiry % 60).toString().padLeft(2, '0')}'
                                : 'The code has expired. Request a new code.',
                            style: Theme.of(context).textTheme.bodySmall,
                          ),
                        if (widget.resetPassword) ...[
                          const SizedBox(height: 16),
                          TextFormField(
                            controller: _password,
                            enabled: !auth.busy,
                            obscureText: _obscure,
                            autofillHints: const [AutofillHints.newPassword],
                            decoration: InputDecoration(
                              labelText: 'New password',
                              helperText:
                                  'At least 12 characters; at most 72 UTF-8 bytes.',
                              prefixIcon: const Icon(Icons.lock_outline),
                              suffixIcon: IconButton(
                                onPressed: () =>
                                    setState(() => _obscure = !_obscure),
                                tooltip: _obscure
                                    ? 'Show password'
                                    : 'Hide password',
                                icon: Icon(
                                  _obscure
                                      ? Icons.visibility_outlined
                                      : Icons.visibility_off_outlined,
                                ),
                              ),
                            ),
                            validator: (value) =>
                                customerPasswordError(value ?? ''),
                          ),
                          const SizedBox(height: 16),
                          TextFormField(
                            controller: _confirm,
                            enabled: !auth.busy,
                            obscureText: _obscure,
                            decoration: const InputDecoration(
                              labelText: 'Confirm new password',
                              prefixIcon: Icon(Icons.lock_outline),
                            ),
                            validator: (value) => value == _password.text
                                ? null
                                : 'Passwords do not match.',
                          ),
                        ],
                        if (_error != null)
                          Padding(
                            padding: const EdgeInsets.only(top: 16),
                            child: Semantics(
                              liveRegion: true,
                              child: Text(
                                _error!,
                                style: TextStyle(
                                  color: Theme.of(context).colorScheme.error,
                                ),
                              ),
                            ),
                          ),
                        if (_notice != null)
                          Padding(
                            padding: const EdgeInsets.only(top: 16),
                            child: Semantics(
                              liveRegion: true,
                              child: Text(_notice!),
                            ),
                          ),
                        const SizedBox(height: 22),
                        FilledButton(
                          onPressed: auth.busy ? null : _submit,
                          child: Text(
                            auth.busy
                                ? 'Please wait…'
                                : widget.resetPassword
                                ? 'Update password'
                                : 'Verify email',
                          ),
                        ),
                        const SizedBox(height: 8),
                        TextButton(
                          onPressed: auth.busy || cooldown > 0 ? null : _resend,
                          child: Text(
                            cooldown > 0
                                ? 'Resend code in ${cooldown}s'
                                : 'Resend code',
                          ),
                        ),
                        TextButton(
                          onPressed: auth.busy
                              ? null
                              : () => context.go('/login'),
                          child: const Text('Back to sign in'),
                        ),
                      ],
                    ),
                  ),
          ),
        ),
      ),
    );
  }
}
