import { describe, expect, it } from "vitest";
import { WORKSPACE_DESTINATIONS, getWorkspaceDestination } from "../shared/workspaceNavigation";

describe("workspace navigation", () => {
  it("keeps player, squad, tournament, scrim, and results creation on distinct task-specific destinations", () => {
    const destinations = Object.values(WORKSPACE_DESTINATIONS);
    expect(destinations.map((item) => item.href)).toHaveLength(new Set(destinations.map((item) => item.href)).size);
    expect(destinations.map((item) => item.href)).not.toContain("/dashboard");
    expect(getWorkspaceDestination("player").href).toBe("/dashboard/player");
    expect(getWorkspaceDestination("captain").href).toBe("/captain");
    expect(getWorkspaceDestination("tournament").href).toBe("/dashboard/tournament");
    expect(getWorkspaceDestination("scrim").href).toBe("/scrims/publish");
  });

  it("uses plain language that distinguishes the Captain role from a general player profile", () => {
    const captain = getWorkspaceDestination("captain");
    const player = getWorkspaceDestination("player");
    expect(captain.action).toBe("LEAD MY SQUAD");
    expect(captain.description).toContain("Lead one squad");
    expect(captain.description).toContain("submit scores for review");
    expect(player.description).toContain("Create your PUBG Mobile identity");
  });
});
