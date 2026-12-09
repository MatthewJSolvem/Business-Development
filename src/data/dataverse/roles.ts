import type { DataverseClient } from './client';

/** The user's security roles: given directly, and through the teams they belong to. */
export async function userRoles(client: Pick<DataverseClient, 'get'>, userId: string): Promise<{ direct: string[]; viaTeams: string[] }> {
  const direct = (await client.get<{ value: { name: string }[] }>(`systemusers(${userId})/systemuserroles_association?$select=name`)).value.map((r) => r.name);
  const teams = await client.get<{ value: { teamroles_association?: { name: string }[] }[] }>(
    `teams?$select=name&$filter=${encodeURIComponent(`teammembership_association/any(u:u/systemuserid eq ${userId})`)}&$expand=teamroles_association($select=name)`,
  );
  const viaTeams = [...new Set(teams.value.flatMap((t) => (t.teamroles_association ?? []).map((r) => r.name)))].filter((r) => !direct.includes(r));
  return { direct, viaTeams };
}
