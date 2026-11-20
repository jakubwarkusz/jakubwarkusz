import { readFileSync, writeFileSync } from "node:fs";

const USER = "jakubwarkusz";
const OUT = ".github/images";

async function graphql(query, variables) {
    const response = await fetch("https://api.github.com/graphql", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ query, variables }),
    });
    const json = await response.json();
    if (!response.ok || json.errors) {
        throw new Error(JSON.stringify(json.errors ?? json));
    }
    return json.data;
}

const CALENDAR = `query($login: String!, $from: DateTime, $to: DateTime) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      contributionYears
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
  }
}`;

async function calendar(from, to) {
    const data = await graphql(CALENDAR, { login: USER, from, to });
    return data.user.contributionsCollection;
}

const { contributionYears: years } = await calendar();
const all = [];
let total = 0;
for (const year of years) {
    const collection = await calendar(`${year}-01-01T00:00:00Z`, `${year}-12-31T23:59:59Z`);
    total += collection.contributionCalendar.totalContributions;
    for (const week of collection.contributionCalendar.weeks) all.push(...week.contributionDays);
}
all.sort((a, b) => a.date.localeCompare(b.date));

const today = new Date().toISOString().slice(0, 10);
let longest = 0;
let run = 0;
for (const day of all) {
    if (day.date > today) break;
    run = day.contributionCount > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
}
let current = 0;
for (let i = all.length - 1; i >= 0; i--) {
    const day = all[i];
    if (day.date > today) continue;
    if (day.contributionCount > 0) current++;
    else if (day.date === today) continue;
    else break;
}

const W = 1600;
const H = 650;
const font = (name) =>
    `data:font/woff2;base64,${readFileSync(`.github/fonts/${name}`).toString("base64")}`;
const mark =
    "m-0.15 15.82l599.08 698.44c92.49-57.45 101.23-222.34 100.38-325.3-0.23-10.56 12.93-15.56 19.8-7.54 163.32 223 403.42 67.44 402.85 50.95l-115.56-134.73c-5.76-6.71-0.96-17.06 7.88-17.06 314.51-0.13 262.52-280.48 262.52-280.48h-309.09v252.43l-216.52-252.43h-359.14l270.26 315.07-5.86 74.97-321.07-374.32z";
const number = (n) => n.toLocaleString("en-US");
const days = (n) => `${n === 1 ? "day" : "days"}`;
const stats = [
    [number(total), "contributions"],
    [`${number(current)} ${days(current)}`, "current streak"],
    [`${number(longest)} ${days(longest)}`, "longest streak"],
];

const covers = `data:image/webp;base64,${readFileSync(`${OUT}/covers.webp`).toString("base64")}`;

const themes = {
    light: { ground: "#fafafa", ink: "#0f0f0f", muted: "#585858" },
    dark: { ground: "#141414", ink: "#f4f4f4", muted: "#9a9a9a" },
};

function svg(mode) {
    const theme = themes[mode];
    const line = stats
        .map(
            ([value, label]) =>
                `<tspan fill="${theme.ink}" font-weight="500">${value}</tspan><tspan fill="${theme.muted}"> ${label}</tspan>`,
        )
        .join(`<tspan dx="28"> </tspan>`);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Jakub Warkusz: I design it and build it. ${number(total)} contributions, current streak ${number(current)} ${days(current)}, longest ${number(longest)} ${days(longest)}">
<style>@font-face{font-family:Ink;src:url(${font("HoxgerInk-Regular.woff2")})}@font-face{font-family:Inter;font-weight:100 900;src:url(${font("Inter-Subset.woff2")})}text{font-feature-settings:"cv01","ss03","tnum"}</style>
<rect width="${W}" height="${H}" fill="${theme.ground}"/>
<text x="74" y="178" font-family="Ink" font-size="150" letter-spacing="-4" fill="${theme.ink}">I design it</text>
<image href="${covers}" x="80" y="244" width="1440" height="196"/>
<text x="${W - 80}" y="584" text-anchor="end" font-family="Ink" font-size="150" letter-spacing="-4" fill="${theme.ink}">and build it.</text>
<svg x="80" y="514" width="44" height="25" viewBox="0 0 1280 720"><path fill="${theme.ink}" d="${mark}"/></svg>
<text x="138" y="535" font-family="Inter" font-size="25" font-weight="500" letter-spacing="-0.2" fill="${theme.ink}">Jakub Warkusz</text>
<text x="80" y="580" font-family="Inter" font-size="19" xml:space="preserve">${line}</text>
</svg>
`;
}

writeFileSync(`${OUT}/header.svg`, svg("light"));
writeFileSync(`${OUT}/header-dark.svg`, svg("dark"));
console.log(`total ${total}, current ${current}, longest ${longest}`);
