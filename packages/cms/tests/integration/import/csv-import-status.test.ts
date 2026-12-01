/**
 * Integration test (spec 025, US4): the CSV import puts imported players on
 * AUTO and runs the status calculation once, after the appearances exist.
 * Synthetic data only.
 * Requires: TEST_DATABASE_URL pointing at a test PostgreSQL database
 */
import { prisma } from "../../../src/config/database";
import { CsvImportService } from "../../../src/services/csv-import/service";
import { PlayerStatusService } from "../../../src/services/PlayerStatusService";

const JUGADORES = Buffer.from(
  `Nombre,Apodo,Invitado Por,Nacimiento,Edad,Altura,Numero,Pie,Posición,DNI,Telefono,Imagen (URL),Status
Juan Pérez,,,,,,,,,,,,ACTIVE
María González,,,,,,,,,,,,ACTIVE
Pedro Ramos,,,,,,,,,,,,INACTIVE
`,
);

const HISTORIAL = Buffer.from(
  `Fecha,Torneo,Comienzo,Finalización,Equipo,Rival,Estadio,Goles Convertidos,Goles Recibidos,Resultado,Conclusión,Apariciones,DT,Comentarios,Foto
10/03/2024,Liga Test,10:00,11:30,Ministros,Rival FC,Estadio Prueba,2,1,2-1,G,TRUE,,Primer partido,
17/03/2024,Liga Test,10:00,11:30,Ministros,Rival FC,Estadio Prueba,1,1,1-1,E,TRUE,,Segundo partido,
`,
);

function apariciones(rows: Array<{ date: string; player: string }>) {
  const lines = rows.map(
    (r) => `${r.date},Rival FC,Liga Test,1-1,E,${r.player},,0,0,0,0,Titular,,`,
  );
  return Buffer.from(
    `Fecha,Rival,Torneo,Resultado,,Jugador,Jugador,Goles,Amarilla,Roja,Asistencia,Titular/Suplente,Comentarios,Posicion\n${lines.join("\n")}\n`,
  );
}

// Juan and Pedro play both games (2 of 2); María never plays
const APARICIONES = apariciones([
  { date: "2024/03/10", player: "Juan Pérez" },
  { date: "2024/03/17", player: "Juan Pérez" },
  { date: "2024/03/10", player: "Pedro Ramos" },
  { date: "2024/03/17", player: "Pedro Ramos" },
]);

async function reset() {
  await prisma.gameParticipant.deleteMany();
  await prisma.game.deleteMany();
  await prisma.player.deleteMany();
  await prisma.opponentTeam.deleteMany();
  await prisma.tournament.deleteMany();
  await prisma.appSetting.deleteMany();
}

const byName = (firstName: string) =>
  prisma.player.findFirstOrThrow({ where: { firstName } });

describe("CSV import: player status (integration)", () => {
  beforeEach(reset);
  afterAll(reset);
  afterEach(() => jest.restoreAllMocks());

  const run = (apariciones = APARICIONES) =>
    CsvImportService.parseAndImport({
      jugadores: JUGADORES,
      historial: HISTORIAL,
      apariciones,
    });

  it("puts every imported player on AUTO and ignores the status column", async () => {
    await run();

    for (const name of ["Juan", "María", "Pedro"]) {
      expect((await byName(name)).statusMode).toBe("AUTO");
    }
  });

  it("derives the status from the imported history, not from the CSV", async () => {
    await run();

    expect((await byName("Juan")).status).toBe("ACTIVE");
    expect((await byName("Pedro")).status).toBe("ACTIVE"); // CSV said INACTIVE
    expect((await byName("María")).status).toBe("INACTIVE"); // CSV said ACTIVE
  });

  it("resets an existing pinned player that the import matches", async () => {
    await prisma.player.create({
      data: { firstName: "Juan", lastName: "Pérez", status: "INACTIVE", statusMode: "MANUAL" },
    });

    await run();

    expect(await byName("Juan")).toMatchObject({ statusMode: "AUTO", status: "ACTIVE" });
  });

  it("runs the calculation exactly once, after the appearances were imported", async () => {
    const original = PlayerStatusService.recalculate.bind(PlayerStatusService);
    let appearancesWhenCalled = -1;
    const spy = jest
      .spyOn(PlayerStatusService, "recalculate")
      .mockImplementation(async (...args) => {
        appearancesWhenCalled = await prisma.gameParticipant.count();
        return original(...args);
      });

    await run();

    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith("csv-import");
    expect(appearancesWhenCalled).toBe(4);
  });

  it("does not calculate or touch other statuses when the import fails", async () => {
    const bystander = await prisma.player.create({
      data: { firstName: "Sin", lastName: "Historia", status: "ACTIVE", statusMode: "AUTO" },
    });
    const spy = jest.spyOn(PlayerStatusService, "recalculate");

    await expect(
      CsvImportService.parseAndImport({
        jugadores: JUGADORES,
        historial: HISTORIAL,
        apariciones: APARICIONES,
        canchas: Buffer.from("Cancha,Direccion\nEstadio Prueba,Calle 1\n"),
        adminUserId: "00000000-0000-4000-8000-0000000000ff", // no such user: the stage throws
      }),
    ).rejects.toThrow();

    expect(spy).not.toHaveBeenCalled();
    expect(
      (await prisma.player.findUniqueOrThrow({ where: { id: bystander.id } })).status,
    ).toBe("ACTIVE");
  });
});
