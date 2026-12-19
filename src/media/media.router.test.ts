import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { prisma } from "../db/prisma.ts";

// An agent keeps the session cookie between requests, like a browser.
let agent = request.agent(app);

beforeEach(async () => {
  // Sessions and media items are deleted together with their user.
  await prisma.user.deleteMany();

  agent = request.agent(app);
  await agent
    .post("/auth/register")
    .send({ email: "user@example.com", password: "password123" });
});

describe("POST /media", () => {
  it("creates an item with the planned status by default", async () => {
    const res = await agent
      .post("/media")
      .send({ title: "Dune", type: "book" });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: "Dune",
      type: "book",
      status: "planned",
      rating: null,
      completedAt: null,
    });
  });

  it("sets the completion date when creating a completed item", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed", rating: 5 });

    const item = await prisma.mediaItem.findFirstOrThrow();
    expect(item.completedAt).toBeInstanceOf(Date);
  });

  it("rejects an item without a title", async () => {
    const res = await agent.post("/media").send({ type: "book" });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.title");
  });
});

describe("GET /media/:id", () => {
  it("returns an item by id", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: item.id, title: "Dune" });
  });

  it("returns 404 for an item that does not exist", async () => {
    const res = await agent.get("/media/999999");

    expect(res.status).toBe(404);
  });
});

describe("PATCH /media/:id", () => {
  it("updates the title of an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent
      .patch(`/media/${item.id}`)
      .send({ title: "Dune Messiah" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: "Dune Messiah", type: "book" });
  });

  it("rejects an empty update", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({});

    expect(res.status).toBe(400);
  });
});

describe("DELETE /media/:id", () => {
  it("deletes an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(204);
    expect(await prisma.mediaItem.count()).toBe(0);
  });
});

describe("GET /media", () => {
  it("returns 401 without a session", async () => {
    const res = await request(app).get("/media");

    expect(res.status).toBe(401);
  });

  it("lists the newest items first by default", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Third" }, { title: "Second" }, { title: "First" }],
    });
  });

  it("filters items by status", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed" });
    await agent
      .post("/media")
      .send({ title: "Hades", type: "game", status: "planned" });

    const res = await agent.get("/media?status=completed");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("returns the requested page with the totals", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media?page=2&perPage=2");

    expect(res.body).toMatchObject({
      items: [{ title: "First" }],
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("rejects an invalid page number", async () => {
    const res = await agent.get("/media?page=0");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.page");
  });
});

describe("GET /media sorted by rating", () => {
  async function add(title: string, rating?: number) {
    await agent
      .post("/media")
      .send(
        rating === undefined
          ? { title, type: "book" }
          : { title, type: "book", status: "completed", rating },
      );
  }

  async function titles(query: string): Promise<string[]> {
    const res = await agent.get(`/media${query}`);
    expect(res.status).toBe(200);
    const body = res.body as { items: { title: string }[] };
    return body.items.map((item) => item.title);
  }

  // Creation order: A(3), B(none), C(5), D(3), E(1), F(none).
  async function seed() {
    await add("A", 3);
    await add("B");
    await add("C", 5);
    await add("D", 3);
    await add("E", 1);
    await add("F");
  }

  it("sorts by highest rating first by default", async () => {
    await seed();

    expect(await titles("?sortBy=rating")).toEqual([
      "C",
      "D",
      "A",
      "E",
      "F",
      "B",
    ]);
    expect(await titles("?sortBy=rating&order=desc")).toEqual([
      "C",
      "D",
      "A",
      "E",
      "F",
      "B",
    ]);
  });

  it("sorts by lowest rating first with order=asc", async () => {
    await seed();

    expect(await titles("?sortBy=rating&order=asc")).toEqual([
      "E",
      "D",
      "A",
      "C",
      "F",
      "B",
    ]);
  });

  it("keeps newest first when all items have no rating", async () => {
    await add("A");
    await add("B");

    expect(await titles("?sortBy=rating")).toEqual(["B", "A"]);
  });

  it("keeps newest first without sortBy", async () => {
    await seed();

    expect(await titles("")).toEqual(["F", "E", "D", "C", "B", "A"]);
  });

  it("ignores a valid order without sortBy", async () => {
    await seed();

    expect(await titles("?order=asc")).toEqual(["F", "E", "D", "C", "B", "A"]);
  });

  it.each([
    "?order=up",
    "?order=",
    "?order=ASC",
    "?order=asc&order=asc",
    "?sortBy=title",
    "?sortBy=",
    "?sortBy=Rating",
    "?sortBy=rating&sortBy=rating",
    "?sortBy=rating&order=up",
  ])("rejects %s with 400", async (query) => {
    const res = await agent.get(`/media${query}`);

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors");
  });

  it("sorts together with the status filter", async () => {
    await seed();

    expect(await titles("?sortBy=rating&status=completed")).toEqual([
      "C",
      "D",
      "A",
      "E",
    ]);
    expect(await titles("?sortBy=rating&order=asc&status=planned")).toEqual([
      "F",
      "B",
    ]);
  });

  it("keeps newest first with status=in_progress, without an error", async () => {
    await agent
      .post("/media")
      .send({ title: "A", type: "game", status: "in_progress" });
    await agent
      .post("/media")
      .send({ title: "B", type: "game", status: "in_progress" });
    await seed();

    expect(await titles("?sortBy=rating&status=in_progress")).toEqual([
      "B",
      "A",
    ]);
  });

  it("ignores another user's items and their ratings", async () => {
    await seed();
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({
      title: "Other",
      type: "book",
      status: "completed",
      rating: 5,
    });

    const res = await agent.get("/media?sortBy=rating&perPage=100");

    expect(res.body).toMatchObject({ totalItems: 6 });
    expect(await titles("?sortBy=rating")).toEqual([
      "C",
      "D",
      "A",
      "E",
      "F",
      "B",
    ]);
  });

  it("continues the order on the next page, inside a group of equal ratings", async () => {
    await seed();

    const page1 = await titles("?sortBy=rating&perPage=2&page=1");
    const page2 = await titles("?sortBy=rating&perPage=2&page=2");
    const page3 = await titles("?sortBy=rating&perPage=2&page=3");

    expect([...page1, ...page2, ...page3]).toEqual([
      "C",
      "D",
      "A",
      "E",
      "F",
      "B",
    ]);
  });

  it("returns the same response format", async () => {
    await seed();

    const res = await agent.get("/media?sortBy=rating&perPage=2");

    expect(Object.keys(res.body as object).sort()).toEqual([
      "items",
      "page",
      "perPage",
      "totalItems",
      "totalPages",
    ]);
    expect(res.body).toMatchObject({ totalItems: 6 });
  });
});

describe("GET /media filtered by type", () => {
  type Created = {
    title: string;
    type: string;
    status?: string;
    rating?: number;
  };

  async function add(item: Created) {
    await agent.post("/media").send(item);
  }

  async function titles(query: string): Promise<string[]> {
    const res = await agent.get(`/media${query}`);
    expect(res.status).toBe(200);
    const body = res.body as { items: { title: string }[] };
    return body.items.map((item) => item.title);
  }

  // Creation order: Dune, Alien, Lost, Hades, Emma, Heat, Ico, Andor.
  async function seed() {
    await add({ title: "Dune", type: "book" });
    await add({ title: "Alien", type: "movie", status: "completed" });
    await add({ title: "Lost", type: "series" });
    await add({ title: "Hades", type: "game" });
    await add({ title: "Emma", type: "book", status: "completed" });
    await add({ title: "Heat", type: "movie", status: "completed" });
    await add({ title: "Ico", type: "game", status: "in_progress" });
    await add({ title: "Andor", type: "series", status: "in_progress" });
  }

  it.each([
    ["book", ["Emma", "Dune"]],
    ["movie", ["Heat", "Alien"]],
    ["series", ["Andor", "Lost"]],
    ["game", ["Ico", "Hades"]],
  ])("returns only items of type %s, newest first", async (type, expected) => {
    await seed();

    expect(await titles(`?type=${type}`)).toEqual(expected);
  });

  it("returns items of all types without type", async () => {
    await seed();

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({ totalItems: 8 });
    expect(await titles("")).toEqual([
      "Andor",
      "Ico",
      "Heat",
      "Emma",
      "Hades",
      "Lost",
      "Alien",
      "Dune",
    ]);
  });

  it("works together with status", async () => {
    await seed();

    expect(await titles("?type=movie&status=completed")).toEqual([
      "Heat",
      "Alien",
    ]);
    expect(await titles("?type=game&status=in_progress")).toEqual(["Ico"]);
  });

  it("returns an empty list when type and status match no common item", async () => {
    await seed();

    const res = await agent.get("/media?type=movie&status=planned");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      items: [],
      totalItems: 0,
      totalPages: 0,
    });
  });

  it("works together with sorting", async () => {
    await add({ title: "A", type: "movie", status: "completed", rating: 3 });
    await add({ title: "B", type: "book", status: "completed", rating: 5 });
    await add({ title: "C", type: "movie", status: "completed", rating: 5 });
    await add({ title: "D", type: "movie" });
    await add({ title: "E", type: "movie", status: "completed", rating: 1 });

    expect(await titles("?type=movie&sortBy=rating")).toEqual([
      "C",
      "A",
      "E",
      "D",
    ]);
    expect(await titles("?type=movie&sortBy=rating&order=asc")).toEqual([
      "E",
      "A",
      "C",
      "D",
    ]);
  });

  it("counts only matching items and continues the order across pages", async () => {
    await seed();

    const page1 = await agent.get("/media?type=game&perPage=1&page=1");
    const page2 = await agent.get("/media?type=game&perPage=1&page=2");

    expect(page1.body).toMatchObject({
      items: [{ title: "Ico" }],
      page: 1,
      perPage: 1,
      totalItems: 2,
      totalPages: 2,
    });
    expect(page2.body).toMatchObject({
      items: [{ title: "Hades" }],
      page: 2,
      totalItems: 2,
      totalPages: 2,
    });
  });

  it("sorts the whole filtered result before it takes the page", async () => {
    await add({ title: "A", type: "movie", status: "completed", rating: 1 });
    await add({ title: "B", type: "book", status: "completed", rating: 5 });
    await add({ title: "C", type: "movie", status: "completed", rating: 5 });
    await add({ title: "D", type: "movie", status: "completed", rating: 3 });

    const page1 = await titles("?type=movie&sortBy=rating&perPage=2&page=1");
    const page2 = await titles("?type=movie&sortBy=rating&perPage=2&page=2");

    expect([...page1, ...page2]).toEqual(["C", "D", "A"]);
  });

  it("answers 200 with an empty list for a type the user has no items of", async () => {
    await add({ title: "Dune", type: "book" });

    const res = await agent.get("/media?type=movie");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      items: [],
      totalItems: 0,
      totalPages: 0,
    });
  });

  it("answers 200 with an empty list when the user has no items at all", async () => {
    const res = await agent.get("/media?type=game");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      items: [],
      totalItems: 0,
      totalPages: 0,
    });
  });

  it("keeps the totals for a page after the last page", async () => {
    await seed();

    const res = await agent.get("/media?type=movie&page=99");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      items: [],
      totalItems: 2,
      totalPages: 1,
    });
  });

  it.each([
    ["an empty value", "type="],
    ["another letter case", "type=Movie"],
    ["an unknown type", "type=music"],
    ["two different types", "type=movie&type=game"],
    ["the same type twice", "type=movie&type=movie"],
  ])("answers 400 for %s", async (_name, query) => {
    await seed();

    const res = await agent.get(`/media?${query}`);

    expect(res.status).toBe(400);
  });

  it("answers 400 for a type that is not allowed, in the same format as status", async () => {
    const bad = await agent.get("/media?type=music");
    const badStatus = await agent.get("/media?status=music");

    expect(bad.status).toBe(400);
    expect(Object.keys(bad.body as object)).toEqual(
      Object.keys(badStatus.body as object),
    );
  });

  it("answers 400 for an invalid type even when the other parameters are valid", async () => {
    const res = await agent.get(
      "/media?type=music&status=planned&sortBy=rating&page=1",
    );

    expect(res.status).toBe(400);
  });

  it("ignores unknown parameters", async () => {
    await seed();

    expect(await titles("?type=book&color=red")).toEqual(["Emma", "Dune"]);
  });

  it("never returns another user's items and does not count them", async () => {
    await seed();
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Theirs", type: "movie" });

    const res = await agent.get("/media?type=movie");

    expect(res.body).toMatchObject({ totalItems: 2 });
    expect(await titles("?type=movie")).toEqual(["Heat", "Alien"]);
  });

  it("returns the same response format", async () => {
    await seed();

    const res = await agent.get("/media?type=movie");

    expect(Object.keys(res.body as object).sort()).toEqual([
      "items",
      "page",
      "perPage",
      "totalItems",
      "totalPages",
    ]);
  });
});

describe("another user's items", () => {
  beforeEach(async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Hades", type: "game" });
  });

  it("returns 404 when reading another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(404);
  });

  it("returns 404 and changes nothing when updating another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({ title: "Mine" });

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.findFirstOrThrow()).toEqual(item);
  });

  it("returns 404 and keeps the item when deleting another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.count()).toBe(1);
  });

  it("lists only the user's own items", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });
});
