import { api, APIError, esc, clock, pirates, Pirate } from "../services";
const practiceAccount = { username: "harbourmaster", password: "BrassCompass!" };
export function table(rows: any[], privateView = false) {
  return (
    '<div class="tablewrap"><table><thead><tr>' +
    [
      "Rank",
      "Crew",
      "Completion time",
      ...(privateView ? ["College", "Pirate", "Round", "Status"] : []),
    ]
      .map((k) => "<th>" + k + "</th>")
      .join("") +
    "</tr></thead><tbody>" +
    rows
      .map(
        (r) =>
          '<tr><td class="' +
          (r.rank != null && r.rank <= 3 ? "gold" : "") +
          '">' +
          (r.rank ?? "—") +
          "</td><td>" +
          esc(r.name) +
          "</td><td>" +
          (r.seconds == null ? "Unfinished" : (r.rank == null ? "Prior finish · " : "") + clock(r.seconds, true)) +
          "</td>" +
          (privateView
            ? "<td>" + esc(r.college || "—") + "</td><td>" +
              esc(pirates[r.pirate as Pirate]?.[0] || "Choosing") + "</td><td>" +
              r.round_no + "</td><td>" +
              (r.seconds != null
                ? "Finished"
                : r.connected
                  ? "Connected"
                  : "Away") +
              "</td>"
            : "") +
          "</tr>",
      )
      .join("") +
    "</tbody></table></div>" +
    (rows.length
      ? ""
      : '<p class="empty">The first crew to join will appear here.</p>')
  );
}
export async function dashboard(
  host: HTMLElement,
  notify: (s: string) => void,
  practiceLogin: boolean,
  allowSignup: boolean,
  initialRoom: string,
) {
  const call = (p: string, m = "GET", b?: unknown) =>
    api("admin/" + p, m, b, true);
  const run = (f: () => Promise<void>) => f().catch(async (e) => {
    if (e instanceof APIError && e.status === 401) {
      await render().catch((error) => notify(error.message));
    }
    notify(e.message);
  });
  let room = initialRoom.trim().toUpperCase(),
    page = "Event",
    draft: any;
  const field = (label: string, id: string, value = "", type = "text") =>
    "<label>" +
    label +
    '<input id="' +
    id +
    '" type="' +
    type +
    '" value="' +
    esc(value) +
    '" required></label>';
  const val = (id: string) =>
    (host.querySelector("#" + id) as HTMLInputElement).value;
  async function render() {
    let rooms: any[];
    try {
      rooms = await call("rooms");
    } catch (e: any) {
      if (e.status !== 401) throw e;
      localStorage.removeItem("lt.admin");
      host.dataset.screen = "login";
      const practicePanel = practiceLogin
        ? '<section class="practice-account" id="practicePanel"><h2>Local test organiser</h2>' +
          '<p>Use the built-in account to open room controls on this computer.</p>' +
          '<button class="primary" id="testLogin">Sign in with test account</button>' +
          '<p class="credentials">Username <code>' + practiceAccount.username + '</code> · Password <code>' + practiceAccount.password + '</code></p></section>'
        : "";
      host.innerHTML =
        practicePanel +
        '<form id="login"><h2>Organiser sign-in</h2>' +
        '<label>Organiser name<input id="user" name="username" autocomplete="username" required maxlength="64"></label>' +
        '<label>Password<input id="pass" name="password" type="password" autocomplete="current-password" required maxlength="128"></label>' +
        '<button class="primary">Sign in</button></form>' +
        (allowSignup
          ? '<button class="account-switch" id="showSignup" type="button">New organiser? Create an account</button>' +
            '<form id="signup" hidden><h2>Create a local account</h2>' +
            '<p>Local organiser accounts can manage every room on this computer.</p>' +
            '<label>Organiser name <span class="field-note">3–32 letters, numbers, dots, underscores or hyphens.</span><input id="newUser" name="username" autocomplete="username" required minlength="3" maxlength="32" pattern="[A-Za-z0-9][A-Za-z0-9_.-]{2,31}"></label>' +
            '<label>Password <span class="field-note">Use at least 12 characters.</span><input id="newPass" name="new-password" type="password" autocomplete="new-password" required minlength="12" maxlength="128"></label>' +
            '<label>Confirm password<input id="confirmPass" type="password" autocomplete="new-password" required minlength="12" maxlength="128"></label>' +
            '<button class="primary">Create account</button>' +
            '<button class="account-switch" id="showLogin" type="button">Already have an account? Sign in</button></form>'
          : "") +
        '<p id="loginError" class="error" role="alert"></p>';
      const form = host.querySelector<HTMLFormElement>("#login")!;
      const signup = host.querySelector<HTMLFormElement>("#signup");
      const buttons = host.querySelectorAll<HTMLButtonElement>("button");
      const error = host.querySelector<HTMLElement>("#loginError")!;
      let signingIn = false;
      const showSignup = host.querySelector<HTMLButtonElement>("#showSignup");
      const showLogin = host.querySelector<HTMLButtonElement>("#showLogin");
      if (showSignup && signup) {
        showSignup.onclick = () => {
          form.hidden = true;
          showSignup.hidden = true;
          const panel = host.querySelector<HTMLElement>("#practicePanel");
          if (panel) panel.hidden = true;
          signup.hidden = false;
          error.textContent = "";
          host.querySelector<HTMLInputElement>("#newUser")!.focus();
        };
      }
      if (showLogin && signup) {
        showLogin.onclick = () => {
          signup.hidden = true;
          form.hidden = false;
          if (showSignup) showSignup.hidden = false;
          const panel = host.querySelector<HTMLElement>("#practicePanel");
          if (panel) panel.hidden = false;
          error.textContent = "";
          host.querySelector<HTMLInputElement>("#user")!.focus();
        };
      }
      const signIn = async (username: string, password: string) => {
        if (signingIn) return;
        signingIn = true;
        buttons.forEach((b) => b.disabled = true);
        error.textContent = "";
        try {
          const res = await call("login", "POST", { username, password });
          localStorage.setItem("lt.admin", res.token);
          await render();
        } catch (err) {
          error.textContent = (err as Error).message;
        } finally {
          signingIn = false;
          buttons.forEach((b) => b.disabled = false);
        }
      };
      form.onsubmit = (event) => {
        event.preventDefault();
        void signIn(val("user"), val("pass"));
      };
      if (signup) {
        signup.onsubmit = (event) => {
          event.preventDefault();
          if (signingIn) return;
          if (val("newPass") !== val("confirmPass")) {
            error.textContent = "The passwords do not match.";
            return;
          }
          signingIn = true;
          buttons.forEach((b) => b.disabled = true);
          error.textContent = "";
          void call("signup", "POST", {
            username: val("newUser"),
            password: val("newPass"),
          }).then((res) => {
            localStorage.setItem("lt.admin", res.token);
            return render();
          }).catch((err) => {
            error.textContent = (err as Error).message;
          }).finally(() => {
            signingIn = false;
            buttons.forEach((b) => b.disabled = false);
          });
        };
      }
      const testLogin = host.querySelector<HTMLButtonElement>("#testLogin");
      if (testLogin) testLogin.onclick = () => void signIn(practiceAccount.username, practiceAccount.password);
      return;
    }
    host.dataset.screen = "dashboard";
    if (!rooms.some((r) => r.id === room)) {
      if (room) notify("Room " + room + " is unavailable. Select a room below.");
      room = rooms[0]?.id || "";
    }
    const data = room ? await call("rooms/" + room) : null;
    const url = new URL(location.href);
    if (room) url.searchParams.set("room", room);
    else url.searchParams.delete("room");
    history.replaceState(null, "", url);
    const tabs = ["Event", "Content", "Competition", "New room"];
    host.innerHTML =
      '<div class="row"><label>Room<select id="roomSelect">' +
      rooms
        .map(
          (r) =>
            "<option " +
            (r.id === room ? "selected" : "") +
            ">" +
            esc(r.id) +
            "</option>",
        )
        .join("") +
      '</select></label><button id="logout" class="minor">Sign out</button></div><div class="tabs">' +
      tabs
        .map(
          (t) =>
            '<button data-tab="' +
            t +
            '" class="' +
            (t === page ? "sel" : "") +
            '">' +
            t +
            "</button>",
        )
        .join("") +
      '</div><div id="pane"></div>';
    const pane = host.querySelector<HTMLElement>("#pane")!;
    host.querySelector<HTMLSelectElement>("#roomSelect")!.onchange = (e) => {
      room = (e.target as HTMLSelectElement).value;
      run(async () => {
        host.inert = true;
        try { await render(); }
        catch (err) {
          room = data.id;
          host.querySelector<HTMLSelectElement>("#roomSelect")!.value = room;
          throw err;
        }
        finally { host.inert = false; }
      });
    };
    host.querySelector<HTMLElement>("#logout")!.onclick = () => {
      run(async () => {
        await call("logout", "POST");
        localStorage.removeItem("lt.admin");
        await render();
      });
    };
    host.querySelectorAll<HTMLElement>("[data-tab]").forEach(
      (b) =>
        (b.onclick = () => {
          page = b.dataset.tab!;
          run(render);
        }),
    );
    const command = async (command: string, value = "", team = "") => {
      await call("rooms/" + data.id + "/command", "POST", {
        command,
        value,
        team,
      });
      if (command === "publish" && room === data.id) page = "Event";
      await render();
    };
    if (page === "New room" || !data) {
      pane.innerHTML =
        "<form>" +
        field("Room ID", "newroom") +
        field("Room password", "newpass", "", "password") +
        '<p>Publish the room rules before starting the competition.</p><button class="primary">Create room</button></form>';
      pane.querySelector("form")!.onsubmit = (e) => {
        e.preventDefault();
        run(async () => {
          const r = await call("rooms", "POST", {
            room: val("newroom"),
            password: val("newpass"),
          });
          room = r.room;
          page = "Event";
          await render();
        });
      };
      return;
    }
    if (page === "Event") {
      const waiting = data.status === "waiting";
      const publishFirst = waiting && !data.rules_published;
      const startLabel = publishFirst ? "Review room rules" : "Start competition";
      pane.innerHTML =
        '<p class="status">Room ' +
        esc(room) +
        " · " +
        esc(data.status) +
        " · Entry " +
        (data.entry_open ? "open" : "closed") +
        '</p>' + (waiting
          ? '<p>' + (publishFirst ? 'Publish the competition rules to enable Start.'
            : 'Starting opens the voyage for every crew in ' + esc(room) + ' and starts the shared clock.') + '</p>' : '') +
        '<div class="row">' +
        [
          data.status === "waiting"
            ? startLabel
            : data.status === "paused"
              ? "Resume"
              : "Pause",
          data.entry_open ? "Close entry" : "Open entry",
          "Export CSV",
        ]
          .map(
            (t) =>
              '<button class="' + (t === startLabel || t === "Resume" ? "primary" : "minor") + '" data-command="' +
              t +
              '">' +
              t +
              "</button>",
          )
          .join("") +
        '</div><form id="ann">' +
        field("Announcement", "announcement", data.announcement) +
        '<button class="minor">Send announcement</button></form><details><summary>Change room password</summary><form id="password">' +
        field("New password", "pw", "", "password") +
        '<button class="minor">Save password</button></form></details><details><summary>Update a crew’s college or affiliation</summary>' +
        '<p>This optional label helps identify teams on the roster and CSV export. It does not affect gameplay.</p><form id="college">' +
        field("Crew name", "crew") +
        '<label>College or organisation (optional)<input id="school" maxlength="100" autocomplete="organization"></label>' +
        '<button class="minor">Save affiliation</button></form></details><h3>Crews aboard</h3><div id="livecrews">' +
        table(data.teams, true) +
        "</div>";
      pane.querySelectorAll<HTMLElement>("[data-command]").forEach(
        (b) =>
          (b.onclick = () =>
            run(async () => {
              const t = b.dataset.command!;
              if (t === "Review room rules") {
                page = "Competition";
                await render();
              } else if (t === "Export CSV") {
                const csv = await call("rooms/" + room + "/export");
                const u = URL.createObjectURL(
                  new Blob([csv], { type: "text/csv" }),
                );
                const a = document.createElement("a");
                a.href = u;
                a.download = room + "-results.csv";
                a.click();
                setTimeout(() => URL.revokeObjectURL(u), 1000);
              } else {
                b.setAttribute("disabled", "");
                try { await command(t.split(" ")[0].toLowerCase()); }
                finally { b.removeAttribute("disabled"); }
              }
            })),
      );
      for (const [form, cmd, id] of [
        ["ann", "announce", "announcement"],
        ["password", "password", "pw"],
        ["college", "college", "school"],
      ])
        pane.querySelector<HTMLFormElement>("#" + form)!.onsubmit = (e) => {
          e.preventDefault();
          run(() =>
            command(cmd, val(id), cmd === "college" ? val("crew") : ""),
          );
        };
      const live = pane.querySelector<HTMLElement>("#livecrews")!;
      const refresh = async () => {
        if (!live.isConnected) return;
        try {
          const d = await call("rooms/" + room);
          if (!live.isConnected) return;
          if (d.status !== data.status || d.entry_open !== data.entry_open || d.rules_published !== data.rules_published) {
            await render();
            return;
          }
          live.innerHTML = table(d.teams, true);
        } catch (error) {
          if (error instanceof APIError && error.status === 401 && live.isConnected) {
            run(render);
            return;
          }
        }
        if (live.isConnected) setTimeout(refresh, 5000);
      };
      setTimeout(refresh, 5000);
      return;
    }
    draft = structuredClone(data.draft);
    const scoring = page === "Competition";
    const statRules = Object.keys(draft.rules).filter((k) => k !== "tiebreak");
    const sections = scoring
      ? []
      : [
          ...Object.entries(draft.riddles).map(([k, v]) => ["riddles", k, v]),
          ["tracking", "", draft.tracking],
          ...Object.entries(draft.challenges).map(([k, v]) => [
            "challenges",
            k,
            v,
          ]),
        ];
    pane.innerHTML =
      "<p>Draft for " +
      esc(room) +
      ". Published rules are frozen when the room starts.</p>" +
      (scoring
        ? "<p>Start sets one clock for every crew. Opening the final vault records a crew’s time and rank. Pausing freezes the race and chest cooldowns.</p>" +
          "<details><summary>Optional points for event records</summary><p>Points are available in the CSV. Completion time alone determines rank.</p>" +
          statRules.map((k) => field(k === "limit_minutes" ? "Time bonus target (minutes)" : k.replaceAll("_", " "),
            "rule-" + k, String(draft.rules[k]), "number")).join("") + "</details>"
        : sections
            .map(
              ([group, k, v]: any) =>
                "<details><summary>" +
                esc(
                  group === "riddles"
                    ? k + " chest"
                    : group === "tracking"
                      ? "Island coordinates"
                      : "Cipher seal " + k,
                ) +
                "</summary>" +
                Object.entries(v)
                  .map(
                    ([f, value]) =>
                      "<label>" +
                      esc(f) +
                      '<textarea data-group="' +
                      group +
                      '" data-id="' +
                      k +
                      '" data-field="' +
                      f +
                      '">' +
                      esc(value) +
                      "</textarea></label>",
                  )
                  .join("") +
                "</details>",
            )
            .join("")) +
      '<div class="row"><button class="minor" id="preview">Preview draft</button><button class="minor" id="save">Save draft</button><button class="primary" id="publish" ' +
      (data.status !== "waiting" ? "disabled" : "") +
      '>Publish</button></div><div id="proof"></div>';
    function gather() {
      if (scoring) {
        for (const k of statRules) draft.rules[k] = Number(val("rule-" + k));
      } else
        pane
          .querySelectorAll<HTMLTextAreaElement>("[data-field]")
          .forEach((t) => {
            const obj = t.dataset.id
              ? draft[t.dataset.group!][t.dataset.id]
              : draft.tracking;
            obj[t.dataset.field!] = t.value;
          });
    }
    pane.querySelector<HTMLElement>("#preview")!.onclick = () => {
      gather();
      pane.querySelector("#proof")!.innerHTML =
        "<h3>Draft preview</h3><pre>" +
        esc(
          scoring
            ? "Fastest vault completion wins. Each chest locks for two minutes after three incorrect offers."
            : sections
                .map(([g, k]: any) => (k ? draft[g][k] : draft.tracking).prompt)
                .join("\n\n"),
        ) +
        "</pre>";
    };
    const save = async () => {
      gather();
      await call("rooms/" + room + "/draft", "PUT", draft);
      notify("Draft saved.");
    };
    pane.querySelector<HTMLElement>("#save")!.onclick = () => run(save);
    pane.querySelector<HTMLElement>("#publish")!.onclick = () =>
      run(async () => {
        await save();
        await command("publish");
        notify("Content published.");
      });
  }
  await render();
}
