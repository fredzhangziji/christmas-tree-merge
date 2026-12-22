// Mobile Tilt Gravity Controller (iOS Safari / WeChat WKWebView / Android Chrome + Desktop key preview)

export type TiltEnableResult = 'enabled' | 'denied' | 'disabled';

interface DeviceOrientationEventWithPerm {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

export class TiltGravityController {
  private enabled = false;
  private hasSensorSignal = false;
  private smoothedTilt = 0; // -1 (left) to +1 (right)
  private keyTilt = 0; // Desktop arrow/AD fallback while tilt mode is ON
  private onTiltChange: (tiltX: number, active: boolean) => void;
  private sensorDetectTimer: number | null = null;
  private onNoSensorHint?: () => void;

  constructor(
    onTiltChange: (tiltX: number, active: boolean) => void,
    onNoSensorHint?: () => void
  ) {
    this.onTiltChange = onTiltChange;
    this.onNoSensorHint = onNoSensorHint;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public isUsingRealSensor(): boolean {
    return this.hasSensorSignal;
  }

  public async toggle(): Promise<TiltEnableResult> {
    if (this.enabled) {
      this.disable();
      return 'disabled';
    }
    return this.enable();
  }

  public async enable(): Promise<TiltEnableResult> {
    // iOS 13+ (including WeChat iOS WKWebView over HTTPS) requires explicit permission inside user gesture
    const DOE = window.DeviceOrientationEvent as unknown as DeviceOrientationEventWithPerm | undefined;
    if (DOE && typeof DOE.requestPermission === 'function') {
      try {
        const perm = await DOE.requestPermission();
        if (perm !== 'granted') {
          return 'denied';
        }
      } catch {
        return 'denied';
      }
    }

    this.enabled = true;
    this.hasSensorSignal = false;
    this.smoothedTilt = 0;
    this.keyTilt = 0;

    window.addEventListener('deviceorientation', this.handleOrientation);
    window.addEventListener('devicemotion', this.handleMotion);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    this.onTiltChange(0, true);

    // If no mobile sensor event fires within 900ms (e.g. desktop browser), show a friendly hint
    if (this.sensorDetectTimer !== null) clearTimeout(this.sensorDetectTimer);
    this.sensorDetectTimer = window.setTimeout(() => {
      if (this.enabled && !this.hasSensorSignal) {
        this.onNoSensorHint?.();
      }
    }, 900);

    return 'enabled';
  }

  public disable(): void {
    this.enabled = false;
    this.smoothedTilt = 0;
    this.keyTilt = 0;
    if (this.sensorDetectTimer !== null) {
      clearTimeout(this.sensorDetectTimer);
      this.sensorDetectTimer = null;
    }
    window.removeEventListener('deviceorientation', this.handleOrientation);
    window.removeEventListener('devicemotion', this.handleMotion);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.onTiltChange(0, false);
  }

  private applyRawNormalizedTilt(raw: number): void {
    // Small hand-wobble deadzone (~14% of max tilt ≈ 5.5 degrees) so holding normally stays steady
    const deadzone = 0.14;
    let adjusted = 0;
    if (Math.abs(raw) > deadzone) {
      const sign = Math.sign(raw);
      adjusted = sign * Math.min(1, (Math.abs(raw) - deadzone) / (1 - deadzone));
    }
    // Smooth low-pass filter to eliminate gyroscope jitter
    this.smoothedTilt += (adjusted - this.smoothedTilt) * 0.2;
    if (Math.abs(this.smoothedTilt) < 0.005) this.smoothedTilt = 0;
    this.onTiltChange(this.smoothedTilt, true);
  }

  private handleOrientation = (e: DeviceOrientationEvent): void => {
    if (!this.enabled) return;
    if (e.gamma === null || e.gamma === undefined || Number.isNaN(e.gamma)) return;

    this.hasSensorSignal = true;
    // Portrait phone: gamma > 0 means tilted right, gamma < 0 means tilted left
    // Clamp effective tilt range to ±40 degrees -> normalized [-1, +1]
    const screenAngle =
      typeof screen.orientation?.angle === 'number'
        ? screen.orientation.angle
        : ((window as unknown as { orientation?: number }).orientation ?? 0);

    let tiltDeg = e.gamma;
    if (screenAngle === 90 && e.beta !== null) {
      tiltDeg = e.beta;
    } else if (screenAngle === -90 || screenAngle === 270) {
      tiltDeg = -(e.beta ?? 0);
    }

    const clamped = Math.max(-40, Math.min(40, tiltDeg));
    this.applyRawNormalizedTilt(clamped / 40);
  };

  private handleMotion = (e: DeviceMotionEvent): void => {
    // Fallback only if DeviceOrientation gamma never fires on an older Android WebView
    if (!this.enabled || this.hasSensorSignal) return;
    const acc = e.accelerationIncludingGravity;
    if (!acc || acc.x === null || acc.x === undefined || Number.isNaN(acc.x)) return;

    // On mobile browsers, tilting right produces positive or negative x depending on platform;
    // normalize gently against ~6.5 m/s^2 (~40 deg of 9.8)
    const isIOS = /iP(hone|ad|od)/i.test(navigator.userAgent);
    const signedX = isIOS ? acc.x : -acc.x;
    if (Math.abs(signedX) > 0.05) {
      this.hasSensorSignal = true;
    }
    const normalized = Math.max(-1, Math.min(1, signedX / 6.5));
    this.applyRawNormalizedTilt(normalized);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (!this.enabled) return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      this.keyTilt = -0.85;
      this.onTiltChange(this.keyTilt, true);
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      this.keyTilt = 0.85;
      this.onTiltChange(this.keyTilt, true);
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    if (!this.enabled) return;
    if (
      (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') &&
      this.keyTilt < 0
    ) {
      this.keyTilt = 0;
      this.onTiltChange(0, true);
    } else if (
      (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') &&
      this.keyTilt > 0
    ) {
      this.keyTilt = 0;
      this.onTiltChange(0, true);
    }
  };
}
