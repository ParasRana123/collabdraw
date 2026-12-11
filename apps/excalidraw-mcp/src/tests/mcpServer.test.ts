import test from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createMcpServer } from "../server.js";

test("McpServer exposes all tools with JSON schema properties, resources, and prompts", async () => {
  const server = createMcpServer();
  const client = new Client({ name: "test-client", version: "1.0.0" });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

  await Promise.all([
    server.connect(serverTransport),
    client.connect(clientTransport),
  ]);

  try {
    const toolsResult = await client.listTools();
    const toolNames = toolsResult.tools.map((t) => t.name).sort();
    assert.deepEqual(toolNames, [
      "clear_canvas",
      "create_room",
      "delete_shape",
      "draw_diagram",
      "draw_from_prompt",
      "draw_shape",
      "get_room",
      "list_shapes",
    ]);

    const drawShapeToolDef = toolsResult.tools.find((t) => t.name === "draw_shape");
    assert.ok(drawShapeToolDef);
    const props = drawShapeToolDef.inputSchema.properties as Record<string, unknown>;
    assert.ok("shape_type" in props);
    assert.ok("params" in props);
    assert.ok("roomId" in props);

    const resourcesResult = await client.listResources();
    assert.ok(
      resourcesResult.resources.some(
        (r) => r.uri === "collabdraw://shapes/schema"
      )
    );

    const schemaResource = await client.readResource({
      uri: "collabdraw://shapes/schema",
    });
    const textContent = schemaResource.contents[0];
    assert.ok(textContent && "text" in textContent && typeof textContent.text === "string");
    const parsedSchema = JSON.parse(textContent.text as string);
    assert.ok("shapes" in parsedSchema);
    assert.ok("rect" in parsedSchema.shapes);

    const promptsResult = await client.listPrompts();
    assert.ok(promptsResult.prompts.some((p) => p.name === "create_diagram"));

    const prompt = await client.getPrompt({
      name: "create_diagram",
      arguments: { topic: "Microservices", roomId: "1" },
    });
    assert.ok(prompt.messages.length > 0);

    const badCall = await client.callTool({
      name: "draw_shape",
      arguments: {
        shape_type: "invalid_shape",
        params: {},
        roomId: "1",
      },
    });
    assert.equal(badCall.isError, true);
  } finally {
    await client.close();
    await server.close();
  }
});
