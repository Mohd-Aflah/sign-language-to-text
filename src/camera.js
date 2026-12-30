// What to tell people when the camera does not start. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
/** error: what getUserMedia reported. secure and supported describe the page and the browser. */
export function cameraProblem(error, { secure = true, supported = true } = {}) {
  if (!secure) return 'The camera needs a secure address. Open this page with https, or from localhost.';
  if (!supported) return 'This browser cannot use a camera. Try another browser, or read a photo instead.';
  switch (error?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'The camera is blocked. Allow it for this page in your browser, and in the privacy settings of your device, then start again.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'No camera was found. Connect one, read a photo instead, or watch the demo.';
    case 'NotReadableError':
    case 'AbortError':
      return 'The camera is in use or does not answer. Close other apps and tabs that use it, then start again.';
    case 'DetectorError':
      return 'The hand detector could not be loaded. Check your connection, then start again.';
    default:
      return 'The camera could not start. Close other apps that use it, then try again.';
  }
}
