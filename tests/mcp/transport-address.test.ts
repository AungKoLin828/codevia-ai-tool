import assert from "node:assert/strict";
import test from "node:test";
import { isPublicMcpAddress } from "../../src/server/mcp-transport.js";

test("MCP transport accepts globally routable addresses", () => {
  assert.equal(isPublicMcpAddress("8.8.8.8"), true);
  assert.equal(isPublicMcpAddress("1.1.1.1"), true);
  assert.equal(isPublicMcpAddress("2606:4700:4700::1111"), true);
});

test("MCP transport rejects private, local, reserved and mapped addresses", () => {
  for (const address of [
    "0.0.0.0",
    "10.1.2.3",
    "100.64.0.1",
    "127.0.0.1",
    "169.254.1.1",
    "172.20.0.1",
    "192.168.1.1",
    "192.0.2.1",
    "198.51.100.1",
    "203.0.113.1",
    "224.0.0.1",
    "::",
    "::1",
    "::ffff:8.8.8.8",
    "fc00::1",
    "fe80::1",
    "ff02::1",
    "2001:db8::1",
    "2002::1",
  ]) {
    assert.equal(isPublicMcpAddress(address), false, address);
  }
});
