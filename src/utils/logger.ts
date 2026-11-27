export class DiagnosticLogger {
  private static format(level: string, tag: string, message: string, data?: any) {
    const time = new Date().toISOString();
    const prefix = `[LokshahiLogger][${time}][${level.toUpperCase()}]-[${tag}]`;
    if (data !== undefined) {
      console.log(`${prefix} ${message}`, data);
    } else {
      console.log(`${prefix} ${message}`);
    }
  }

  static info(tag: string, message: string, data?: any) {
    this.format('INFO', tag, message, data);
  }

  static warn(tag: string, message: string, data?: any) {
    this.format('WARN', tag, message, data);
  }

  static error(tag: string, message: string, data?: any) {
    this.format('ERROR', tag, message, data);
  }

  static step(tag: string, stepName: string, status: 'START' | 'SUCCESS' | 'FAIL', details?: any) {
    this.format(status === 'FAIL' ? 'ERROR' : 'INFO', tag, `STEP [${stepName}] -> ${status}`, details);
  }
}
