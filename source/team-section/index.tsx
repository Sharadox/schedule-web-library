"use client";
import { Checkbox } from "@sharadox/interface-web-library/checkbox";
import { TextField } from "@sharadox/interface-web-library/text-field";
import { ResourceList } from "@sharadox/schedule-web-library/resource-list";
import { SCHEDULE_WORDS, say } from "@sharadox/schedule-web-library/schedule-words";
import styles from "./index.module.scss";
import type { TeamSectionProperties } from "@sharadox/schedule-web-library/team-section/type";
import type { Team } from "@sharadox/schedule-web-library/schedule/type";

/** The team a form describes. */
const readTeam = (form: FormData, team: Team | undefined): Team => ({
  id: team?.id ?? "",
  identifier: String(form.get("identifier")).trim(),
  memberIds: form.getAll("member").map(String),
});

/**
 * The Teams section: each team's name and members, Add Team first, then Edit (its identifier and members, ticked
 * from the staff) and Delete (refused while a visit books it). Each action shows only when its callback is given:
 * none, and the teams are read-only.
 *
 * @example
 * <TeamSection locale="en" teams={teams} people={staff} teamLabel={(identifier) => words[identifier]} onCreate={create} onUpdate={update} onDelete={remove} />
 */
export function TeamSection({
  locale,
  teams,
  people,
  teamLabel = (identifier) => identifier,
  onCreate,
  onUpdate,
  onDelete,
  hideTitle,
}: TeamSectionProperties) {
  const name = (id: string) => people.find((person) => person.id === id)?.label ?? id;
  return (
    <ResourceList<Team>
      locale={locale}
      title={hideTitle ? undefined : say(SCHEDULE_WORDS.team.teams, locale)}
      description={hideTitle ? undefined : say(SCHEDULE_WORDS.team.teamsText, locale)}
      addLabel={say(SCHEDULE_WORDS.team.add, locale)}
      emptyTitle={say(SCHEDULE_WORDS.team.noTeams, locale)}
      emptyText={say(SCHEDULE_WORDS.team.noTeamsText, locale)}
      items={teams}
      identify={(team) => team.id || team.identifier}
      describe={(team) => (
        <>
          <strong>{teamLabel(team.identifier)}</strong>
          <small>
            {team.memberIds.length > 0
              ? team.memberIds.map(name).join(", ")
              : say(SCHEDULE_WORDS.team.noMembers, locale)}
          </small>
        </>
      )}
      refusalField={(reason) => (reason === "identifier-taken" ? "identifier" : null)}
      fields={(team, errorOn) => (
        <>
          <TextField
            label={say(SCHEDULE_WORDS.team.identifier, locale)}
            hint={say(SCHEDULE_WORDS.team.identifierHint, locale)}
            name="identifier"
            defaultValue={team?.identifier}
            error={errorOn("identifier")}
            required
            maxLength={64}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
          />
          <fieldset className={styles.members}>
            <legend>{say(SCHEDULE_WORDS.team.members, locale)}</legend>
            {people.map((person) => (
              <Checkbox
                key={person.id}
                label={person.label}
                name="member"
                value={person.id}
                defaultChecked={team?.memberIds.includes(person.id)}
              />
            ))}
          </fieldset>
        </>
      )}
      readItem={readTeam}
      addable={onCreate !== undefined}
      editable={() => onUpdate !== undefined}
      onSave={(form, team) => {
        const { identifier, memberIds } = readTeam(form, team);
        return team ? onUpdate!({ teamId: team.id, identifier, memberIds }) : onCreate!({ identifier, memberIds });
      }}
      {...(onDelete ? { onDelete: (team: Team) => onDelete(team.id) } : {})}
    />
  );
}
