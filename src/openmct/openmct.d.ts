// Open MCT ships no type definitions. These cover only what this project uses.
export interface Identifier {
  namespace: string;
  key: string;
}

export interface DomainObject {
  identifier: Identifier;
  name: string;
  type: string;
  location: string;
  locked: boolean;
  composition?: Identifier[];
  configuration?: unknown;
  telemetry?: { values: TelemetryValue[] };
}

export interface TelemetryValue {
  key: string;
  name: string;
  format?: string;
  formatString?: string;
  unit?: string;
  hints: { domain?: number; range?: number };
}

export interface Datum {
  id: string;
  utc: number;
  value: number;
}

export interface TimeBounds {
  start: number;
  end: number;
}

export interface TelemetryRequest extends TimeBounds {
  strategy?: string;
}

export interface OpenMCT {
  setAssetPath(path: string): void;
  install(plugin: unknown): void;
  start(element: HTMLElement): Promise<void>;
  on(event: 'start', callback: () => void): void;
  plugins: Record<string, (options?: unknown) => unknown>;
  time: {
    addClock(clock: unknown): void;
    getClockOffsets(): TimeBounds;
    setClockOffsets(offsets: TimeBounds): void;
    isRealTime(): boolean;
  };
  objects: {
    addRoot(identifier: Identifier): void;
    addProvider(
      namespace: string,
      provider: { get(identifier: Identifier): Promise<DomainObject | undefined> }
    ): void;
  };
  types: { addType(key: string, definition: object): void };
  telemetry: { addProvider(provider: object): void };
}

declare global {
  interface Window {
    openmct: OpenMCT;
  }
}
