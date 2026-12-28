import { createElement, useMemo, useState } from "react";
import { AudioLines, Code2, Layers, PanelsTopLeft, Shapes } from "lucide-react";
import Library from "./Library";

const CATEGORIES = [
  { id: "all", label: "All" },
  { id: "canvas", label: "Canvas" },
  { id: "sync", label: "Sync" },
  { id: "audio", label: "Audio" },
  { id: "ui", label: "UI" },
];

const releases = [
  {
    version: "v2.5.0",
    date: "December 2026",
    icon: Layers,
    categories: ["canvas", "sync", "ui"],
    summary: "Studio presets, split pane & preferences desk",
    highlights: [
      "Launch directly into curated room presets including System Architecture, Sprint Wireframe, and Pair Coding.",
      "Pin favorite rooms, sort your studio lobby, and copy room invite links in one click.",
      "Configure canvas surface defaults, editor font sizing, and live WebAudio microphone checks in Settings.",
    ],
  },
  {
    version: "v2.4.0",
    date: "November 2026",
    icon: PanelsTopLeft,
    categories: ["ui"],
    summary: "A new home for Voxa",
    highlights: [
      "The landing page opens with a full-width vermilion poster.",
      "Explore how the room works by switching between exploded and stacked views.",
      "Use the slide-out navigation to jump between pages. Press Escape to close it.",
    ],
  },
  {
    version: "v2.3.0",
    date: "October 2026",
    icon: AudioLines,
    categories: ["audio", "sync"],
    summary: "Voice chat and presence",
    highlights: [
      "WebRTC carries audio between teammates. Socket.IO handles connection setup.",
      "Speaking indicators show who has the floor.",
      "Mute or unmute your microphone from the room toolbar.",
    ],
  },
  {
    version: "v2.2.0",
    date: "September 2026",
    icon: Code2,
    categories: ["sync", "ui"],
    summary: "A shared code editor",
    highlights: [
      "Edit the same file in Monaco while Yjs merges changes in real time.",
      "Follow each teammate’s cursor as they work.",
      "View the whiteboard and code side by side in split view.",
    ],
  },
  {
    version: "v2.1.0",
    date: "August 2026",
    icon: Shapes,
    categories: ["canvas"],
    summary: "Wireframes and snapping",
    highlights: [
      "Build system diagrams and interface layouts with reusable canvas stencils.",
      "Align objects with magnetic snap-to-grid guides.",
      "Create invite links and manage participant roles through the API.",
    ],
  },
].map((release) => ({
  ...release,
  id: release.version.replaceAll(".", "-"),
  label: release.version,
  search: [
    release.version,
    release.date,
    release.summary,
    ...release.categories,
    ...release.highlights,
  ].join(" "),
}));

export default function Changelog() {
  const [category, setCategory] = useState("all");

  const filteredReleases = useMemo(
    () =>
      category === "all"
        ? releases
        : releases.filter((release) => release.categories.includes(category)),
    [category]
  );

  const categoryCounts = useMemo(() => {
    const map = { all: releases.length, canvas: 0, sync: 0, audio: 0, ui: 0 };
    for (const rel of releases) {
      for (const cat of rel.categories) {
        if (cat in map) map[cat] += 1;
      }
    }
    return map;
  }, []);

  const filterBar = (
    <div className="changelog-filters" role="group" aria-label="Filter releases by area">
      {CATEGORIES.map((item) => (
        <button
          key={item.id}
          type="button"
          className="changelog-filter-pill"
          aria-pressed={category === item.id}
          onClick={() => setCategory(item.id)}
        >
          <span>{item.label}</span>
          <small>{categoryCounts[item.id]}</small>
        </button>
      ))}
    </div>
  );

  return (
    <Library entries={filteredReleases} log headerSlot={filterBar}>
      {(visibleReleases) =>
        visibleReleases.map(({ id, version, date, summary, icon, highlights, categories }) => {
          const isLatest = version === releases[0].version;
          return (
            <article className="library-entry release" key={id} id={id} tabIndex={-1} aria-labelledby={id + "-title"}>
              <div className="release-stamp">{createElement(icon, { "aria-hidden": true })}</div>
              <div>
                <div className="release-meta">
                  <strong>{version}</strong>
                  <span>{date}</span>
                  {isLatest && <em>Latest!</em>}
                </div>
                <h2 id={id + "-title"}>{summary}</h2>
                <div className="changelog-tags" aria-label="Release areas">
                  {categories.map((tag) => (
                    <span className="changelog-tag" key={tag}>{tag}</span>
                  ))}
                </div>
                <ul>{highlights.map((item) => <li key={item}>{item}</li>)}</ul>
              </div>
            </article>
          );
        })
      }
    </Library>
  );
}
