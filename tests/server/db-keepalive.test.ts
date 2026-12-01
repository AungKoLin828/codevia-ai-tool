import assert from "node:assert/strict";
import test from "node:test";
import { runDatabaseKeepalive } from "../../src/server/db-keepalive.js";

test("database keepalive succeeds without retrying when the query works", async () => {
  let calls = 0;
  const result = await runDatabaseKeepalive(async () => {
    calls += 1;
  });

  assert.deepEqual(result, { attempts: 1 });
  assert.equal(calls, 1);
});

test("database keepalive retries transient connection errors with backoff", async () => {
  const delays: number[] = [];
  let calls = 0;
  const result = await runDatabaseKeepalive(
    async () => {
      calls += 1;
      if (calls === 1) {
        throw Object.assign(new Error("Connection reset"), {
          code: "ECONNRESET",
        });
      }
    },
    async (milliseconds) => {
      delays.push(milliseconds);
    },
  );

  assert.deepEqual(result, { attempts: 2 });
  assert.equal(calls, 2);
  assert.deepEqual(delays, [500]);
});

test("database keepalive fails immediately for non-transient errors", async () => {
  const failure = new Error("Invalid database credentials");
  let calls = 0;
  const delays: number[] = [];

  await assert.rejects(
    runDatabaseKeepalive(
      async () => {
        calls += 1;
        throw failure;
      },
      async (milliseconds) => {
        delays.push(milliseconds);
      },
    ),
    failure,
  );
  assert.equal(calls, 1);
  assert.deepEqual(delays, []);
});

test("database keepalive surfaces the final error after exhausting retries", async () => {
  const failures = [0, 1, 2].map((attempt) =>
    Object.assign(new Error(`Connection reset ${attempt}`), {
      code: "ECONNRESET",
    }),
  );
  const delays: number[] = [];
  let calls = 0;

  await assert.rejects(
    runDatabaseKeepalive(
      async () => {
        throw failures[calls++];
      },
      async (milliseconds) => {
        delays.push(milliseconds);
      },
    ),
    failures[2],
  );
  assert.equal(calls, 3);
  assert.deepEqual(delays, [500, 1000]);
});
