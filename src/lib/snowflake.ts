/**
 * Snowflake ID Generator
 * 
 * A distributed unique ID generator based on Twitter's Snowflake algorithm.
 * Generates 64-bit IDs that are:
 * - Time-ordered (sortable by creation time)
 * - Unique across distributed systems
 * - Compact and indexable
 * 
 * Bit layout (64 bits):
 * - 1 bit: Sign (always 0)
 * - 41 bits: Timestamp in milliseconds (epoch: 2020-01-01)
 * - 10 bits: Worker ID (0-1023)
 * - 12 bits: Sequence number (0-4095)
 */

const EPOCH = 1577836800000; // 2020-01-01 00:00:00 UTC
const WORKER_ID_BITS = 10;
const SEQUENCE_BITS = 12;

const MAX_WORKER_ID = (1 << WORKER_ID_BITS) - 1; // 1023
const MAX_SEQUENCE = (1 << SEQUENCE_BITS) - 1; // 4095

const TIMESTAMP_SHIFT = WORKER_ID_BITS + SEQUENCE_BITS; // 22
const WORKER_ID_SHIFT = SEQUENCE_BITS; // 12

class SnowflakeGenerator {
  private workerId: number;
  private sequence: number = 0;
  private lastTimestamp: number = -1;

  constructor(workerId: number = 0) {
    if (workerId < 0 || workerId > MAX_WORKER_ID) {
      throw new Error(`Worker ID must be between 0 and ${MAX_WORKER_ID}`);
    }
    this.workerId = workerId;
  }

  /**
   * Generate a new Snowflake ID
   * @returns A unique Snowflake ID as a string
   */
  generate(): string {
    let timestamp = Date.now();

    // Handle clock moving backwards
    if (timestamp < this.lastTimestamp) {
      throw new Error(
        `Clock moved backwards. Refusing to generate id for ${this.lastTimestamp - timestamp}ms`
      );
    }

    // Same millisecond: increment sequence
    if (timestamp === this.lastTimestamp) {
      this.sequence = (this.sequence + 1) & MAX_SEQUENCE;
      // Sequence exhausted: wait for next millisecond
      if (this.sequence === 0) {
        timestamp = this.waitNextMillis(timestamp);
      }
    } else {
      // New millisecond: reset sequence
      this.sequence = 0;
    }

    this.lastTimestamp = timestamp;

    // Calculate the Snowflake ID
    const timestampPart = BigInt(timestamp - EPOCH) << BigInt(TIMESTAMP_SHIFT);
    const workerIdPart = BigInt(this.workerId) << BigInt(WORKER_ID_SHIFT);
    const sequencePart = BigInt(this.sequence);

    const id = timestampPart | workerIdPart | sequencePart;

    return id.toString();
  }

  /**
   * Wait for the next millisecond
   */
  private waitNextMillis(currentTimestamp: number): number {
    let timestamp = Date.now();
    while (timestamp <= currentTimestamp) {
      timestamp = Date.now();
    }
    return timestamp;
  }

  /**
   * Parse a Snowflake ID to extract its components
   */
  static parse(id: string): {
    timestamp: number;
    workerId: number;
    sequence: number;
    date: Date;
  } {
    const bigId = BigInt(id);

    const timestamp =
      Number(bigId >> BigInt(TIMESTAMP_SHIFT)) + EPOCH;
    const workerId = Number(
      (bigId >> BigInt(WORKER_ID_SHIFT)) & BigInt(MAX_WORKER_ID)
    );
    const sequence = Number(bigId & BigInt(MAX_SEQUENCE));

    return {
      timestamp,
      workerId,
      sequence,
      date: new Date(timestamp),
    };
  }
}

// Default generator instance (worker ID 0)
const defaultGenerator = new SnowflakeGenerator(0);

/**
 * Generate a new Snowflake ID
 * @returns A unique Snowflake ID as a string
 */
export function generateSnowflakeId(): string {
  return defaultGenerator.generate();
}

/**
 * Parse a Snowflake ID to extract its components
 */
export function parseSnowflakeId(id: string) {
  return SnowflakeGenerator.parse(id);
}

/**
 * Create a custom Snowflake generator with a specific worker ID
 */
export function createSnowflakeGenerator(workerId: number): SnowflakeGenerator {
  return new SnowflakeGenerator(workerId);
}

export { SnowflakeGenerator };
