/**
 * Integration test (spec 026): the apariciones.csv "Posicion" column becomes
 * the position played in each game. Synthetic data only.
 * Requires: TEST_DATABASE_URL pointing at a test PostgreSQL database
 */
import request from "supertest";
import jwt from "jsonwebtoken";
import { createApp } from "../../../src/config/server";
import { authConfig } from "../../../src/config/auth";
import { prisma } from "../../../src/config/database";

jest.mock("../../../src/middleware/rate-limiter", () => ({
  authLimiter: (_req: any, _res: any, next: any) => next(),
  registerLimiter: (_req: any, _res: any, next: any) => next(),
  apiLimiter: (_req: any, _res: any, next: any) => next(),
}));

const app = createApp();

const JUGADORES_CSV = Buffer.from(
  `Nombre,Apodo,Invitado Por,Nacimiento,Edad,Altura,Numero,Pie,Posición,DNI,Telefono,Imagen (URL),Status
Juan Pérez,Juancho,,,,,,,delantero,,,,ACTIVE
María González,Maru,,,,,,,,,,,ACTIVE
`,
);

const HISTORIAL_CSV = Buffer.from(
  `Fecha,Torneo,Comienzo,Finalización,Equipo,Rival,Estadio,Goles Convertidos,Goles Recibidos,Resultado,Conclusión,Apariciones,DT,Comentarios,Foto
10/03/2024,Liga Test,10:00,11:30,Ministros,Rival FC,Estadio Prueba,2,1,2-1,G,TRUE,,Primer partido,
17/03/2024,Liga Test,10:00,11:30,Ministros,Rival FC,Estadio Prueba,1,1,1-1,E,FALSE,,Segundo partido,
`,
);

/** Builds an apariciones.csv; `header` lets a test use the accented column name. */
function apariciones(
  rows: Array<{ date: string; player: string; posicion: string }>,
  header = "Posicion",
) {
  const lines = rows.map(
    (r) => `${r.date},Rival FC,Liga Test,1-1,E,${r.player},,0,0,0,0,Titular,,${r.posicion}`,
  );
  return Buffer.from(
    `Fecha,Rival,Torneo,Resultado,,Jugador,Jugador,Goles,Amarilla,Roja,Asistencia,Titular/Suplente,Comentarios,${header}\n${lines.join("\n")}\n`,
  );
}

const G1 = "2024/03/10";
const G2 = "2024/03/17";

describe("CSV import: appearance position (integration)", () => {
  let adminToken: string;

  async function runImport(aparicionesCsv: Buffer) {
    const res = await request(app)
      .post("/api/v1/import/csv")
      .set("Authorization", `Bearer ${adminToken}`)
      .attach("historial", HISTORIAL_CSV, "historial.csv")
      .attach("jugadores", JUGADORES_CSV, "jugadores.csv")
      .attach("apariciones", aparicionesCsv, "apariciones.csv");
    expect(res.status).toBe(202);
    const jobId = res.body.data.jobId;
    let job: any;
    for (let i = 0; i < 80; i += 1) {
      const poll = await request(app)
        .get(`/api/v1/import/jobs/${jobId}`)
        .set("Authorization", `Bearer ${adminToken}`);
      job = poll.body.data;
      if (job.status === "completed" || job.status === "failed") break;
      await new Promise((r) => setTimeout(r, 250));
    }
    expect(job.status).toBe("completed");
    return job;
  }

  /** Position stored for a player's appearance on a given game day (YYYY/MM/DD). */
  async function positionOf(playerFirstName: string, day: string) {
    const [y, m, d] = day.split("/").map(Number) as [number, number, number];
    const start = new Date(Date.UTC(y, m - 1, d, 0, 0, 0));
    const end = new Date(Date.UTC(y, m - 1, d + 1, 0, 0, 0));
    const row = await prisma.gameParticipant.findFirst({
      where: {
        player: { firstName: { startsWith: playerFirstName } },
        game: { date: { gte: start, lt: end } },
      },
    });
    expect(row).not.toBeNull();
    return row!.position;
  }

  beforeAll(async () => {
    const admin = await prisma.user.create({
      data: {
        email: `admin-csv-pos-${Date.now()}@ministrosfc.test`,
        passwordHash: "x",
        firstName: "Admin",
        lastName: "CSV",
        role: "ADMIN",
        registrationStatus: "APPROVED",
      } as never,
    });
    adminToken = jwt.sign({ userId: admin.id, role: "ADMIN" }, authConfig.jwtSecret, {
      expiresIn: "24h",
    });
  });

  it("stores the file's position, which prevails over the player's default", async () => {
    await runImport(
      apariciones([
        { date: G1, player: "Juan Pérez", posicion: "Arquero" },
        { date: G2, player: "Juan Pérez", posicion: "CB" },
      ]),
    );
    expect(await positionOf("Juan", G1)).toBe("GK");
    expect(await positionOf("Juan", G2)).toBe("CB");
    const juan = await prisma.player.findFirst({ where: { firstName: "Juan" } });
    expect(juan?.position).toBe("CF"); // the default is untouched
  });

  it("uses the first value of a comma separated cell", async () => {
    await runImport(
      apariciones([{ date: G1, player: "Juan Pérez", posicion: '"Defensa, Delantero"' }]),
    );
    expect(await positionOf("Juan", G1)).toBe("CB");
  });

  it("accepts the accented 'Posición' header", async () => {
    await runImport(
      apariciones([{ date: G1, player: "Juan Pérez", posicion: "Arquero" }], "Posición"),
    );
    expect(await positionOf("Juan", G1)).toBe("GK");
  });

  it("an empty cell keeps a stored position", async () => {
    await runImport(apariciones([{ date: G1, player: "Juan Pérez", posicion: "Arquero" }]));
    await runImport(apariciones([{ date: G1, player: "Juan Pérez", posicion: "" }]));
    expect(await positionOf("Juan", G1)).toBe("GK");
  });

  it("an empty cell seeds the player's default when nothing is stored, or none without default", async () => {
    await prisma.gameParticipant.deleteMany();
    await runImport(
      apariciones([
        { date: G1, player: "Juan Pérez", posicion: "" },
        { date: G1, player: "María González", posicion: "" },
      ]),
    );
    expect(await positionOf("Juan", G1)).toBe("CF");
    expect(await positionOf("María", G1)).toBeNull();
  });

  it("an unknown value adds a warning and is treated like an empty cell", async () => {
    await prisma.gameParticipant.deleteMany();
    const job = await runImport(
      apariciones([{ date: G1, player: "Juan Pérez", posicion: "Libero Total" }]),
    );
    expect(await positionOf("Juan", G1)).toBe("CF");
    const warnings: string[] = job.result.warnings ?? [];
    expect(
      warnings.some((w) => /posición/i.test(w) && w.includes("Libero Total") && w.includes("Juan")),
    ).toBe(true);
  });

  it("re-importing the same file is idempotent", async () => {
    const file = apariciones([
      { date: G1, player: "Juan Pérez", posicion: "Arquero" },
      { date: G2, player: "Juan Pérez", posicion: "CB" },
    ]);
    await runImport(file);
    const before = await prisma.gameParticipant.count();
    await runImport(file);
    expect(await prisma.gameParticipant.count()).toBe(before);
    expect(await positionOf("Juan", G1)).toBe("GK");
    expect(await positionOf("Juan", G2)).toBe("CB");
  });

  it("an admin edit is overwritten only when the file carries a value", async () => {
    await prisma.gameParticipant.deleteMany();
    await runImport(apariciones([{ date: G1, player: "Juan Pérez", posicion: "Arquero" }]));
    const row = await prisma.gameParticipant.findFirst({
      where: { player: { firstName: { startsWith: "Juan" } } },
    });
    await prisma.gameParticipant.update({ where: { id: row!.id }, data: { position: "LWF" } });

    await runImport(apariciones([{ date: G1, player: "Juan Pérez", posicion: "" }]));
    expect(await positionOf("Juan", G1)).toBe("LWF");

    await runImport(apariciones([{ date: G1, player: "Juan Pérez", posicion: "Arquero" }]));
    expect(await positionOf("Juan", G1)).toBe("GK");
  });
});
