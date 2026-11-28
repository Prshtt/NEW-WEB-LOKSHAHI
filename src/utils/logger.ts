export interface LogEntry {
  id: string;
  time: string;
  level: 'INFO' | 'WARN' | 'ERROR';
  tag: string;
  message: string;
  data?: any;
}

export class DiagnosticLogger {
  private static logs: LogEntry[] = [];
  private static maxLogs = 150;

  private static format(level: 'INFO' | 'WARN' | 'ERROR', tag: string, message: string, data?: any) {
    const time = new Date().toISOString();
    const entry: LogEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      time,
      level,
      tag,
      message,
      data,
    };
    this.logs.unshift(entry);
    if (this.logs.length > this.maxLogs) {
      this.logs.pop();
    }

    const prefix = `[LokshahiLogger][${time}][${level}]-[${tag}]`;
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

  static getLogs(): LogEntry[] {
    return [...this.logs];
  }

  static clearLogs() {
    this.logs = [];
  }
}
