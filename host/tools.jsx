// ExtendScript side of Edit Tools.

// ---------------------------------------------------------------- footage sync

function fsProjectPath() {
    if (!app.project || !app.project.path) return "";
    return app.project.path;
}

function fsMediaPaths() {
    var out = [];
    function walk(item) {
        for (var i = 0; i < item.children.numItems; i++) {
            var c = item.children[i];
            if (c.type === ProjectItemType.BIN) {
                walk(c);
            } else {
                try {
                    var p = c.getMediaPath();
                    if (p) out.push(p);
                } catch (e) {}
            }
        }
    }
    if (app.project) walk(app.project.rootItem);
    return out.join("\n");
}

function fsBin(binPath) {
    var bin = app.project.rootItem;
    if (!binPath) return bin;
    var parts = binPath.split("/");
    for (var p = 0; p < parts.length; p++) {
        var found = null;
        for (var i = 0; i < bin.children.numItems; i++) {
            var c = bin.children[i];
            if (c.type === ProjectItemType.BIN && c.name === parts[p]) { found = c; break; }
        }
        if (!found) {
            found = bin.createBin(parts[p]);
            if (!found) {
                for (var j = 0; j < bin.children.numItems; j++) {
                    var d = bin.children[j];
                    if (d.type === ProjectItemType.BIN && d.name === parts[p]) { found = d; break; }
                }
            }
        }
        bin = found;
    }
    return bin;
}

function fsImport(files, binPath) {
    try {
        return app.project.importFiles(files, true, fsBin(binPath), false) ? "ok" : "fail";
    } catch (e) {
        return "error: " + e.toString();
    }
}

// Re-reads a file that was overwritten on disk (Interview Enhance "Neu berechnen").
function fsRefresh(file) {
    var hit = "nicht im Projekt";
    function walk(item) {
        for (var i = 0; i < item.children.numItems; i++) {
            var c = item.children[i];
            if (c.type === ProjectItemType.BIN) { walk(c); continue; }
            try {
                if (c.getMediaPath() === file) { c.refreshMedia(); hit = "ok"; }
            } catch (e) { hit = "error: " + e.toString(); }
        }
    }
    walk(app.project.rootItem);
    return hit;
}

// Attaches proxies: pairs = [{orig: media path as Premiere reports it, proxy: file}].
// Returns one line per project item: "ok|schon|fail <reason>\t<orig>".
function fsAttachProxies(pairs) {
    var want = {}, out = [];
    for (var i = 0; i < pairs.length; i++) want[pairs[i].orig] = pairs[i].proxy;
    function walk(item) {
        for (var j = 0; j < item.children.numItems; j++) {
            var c = item.children[j], p = null;
            if (c.type === ProjectItemType.BIN) { walk(c); continue; }
            try { p = c.getMediaPath(); } catch (e) { continue; }
            if (!p || !want.hasOwnProperty(p)) continue;
            var r;
            try {
                if (c.hasProxy() && c.getProxyPath() === want[p]) r = "schon";
                else r = c.attachProxy(want[p], 0) ? "ok" : "fail Premiere hat abgelehnt (Framerate/Audiokan\u00e4le/L\u00e4nge passen nicht?)";
            } catch (e2) { r = "fail " + e2.toString(); }
            out.push(r + "\t" + p);
        }
    }
    walk(app.project.rootItem);
    return out.join("\n");
}

// ---------------------------------------------------------------- first sequence

function fsSequenceCount() {
    if (!app.project) return -1;
    return app.project.sequences.numSequences;
}

// Creates a 1920x1080 sequence from a preset and forces the exact frame rate
// (frameTicks = Premiere ticks per frame), then opens it. Returns "ok" or an error.
function fsCreateSequence(name, presetPath, frameTicks) {
    app.enableQE();
    qe.project.newSequence(name, presetPath);
    var seq = null;
    for (var i = 0; i < app.project.sequences.numSequences; i++) {
        var s = app.project.sequences[i];
        if (s.name === name) seq = s;
    }
    if (!seq) return "Sequenz wurde nicht angelegt";
    var st = seq.getSettings();
    st.videoFrameWidth = 1920;
    st.videoFrameHeight = 1080;
    var t = new Time();
    t.ticks = String(frameTicks);
    st.videoFrameRate = t;
    seq.setSettings(st);
    app.project.openSequence(seq.sequenceID);
    var check = seq.getSettings();
    if (check.videoFrameWidth !== 1920 || check.videoFrameHeight !== 1080 || String(check.videoFrameRate.ticks) !== String(frameTicks)) {
        return "Sequenz angelegt, aber Einstellungen weichen ab: " + check.videoFrameWidth + "x" + check.videoFrameHeight + ", " + check.videoFrameRate.ticks + " Ticks/Frame";
    }
    return "ok";
}

// ---------------------------------------------------------------- warp stabilizer
// Shortcut "Edit Tools: Warp Stabilizer": puts Warp Stabilizer on every selected video clip.
// Clips with speed (speed/duration, reverse or time remapping) are nested first, because
// Premiere refuses Warp Stabilizer on them otherwise. Linked audio stays where it is.

function etIsWarpName(n) {
    n = String(n).toLowerCase();
    return n.indexOf("warp") >= 0 || n.indexOf("verkrümmung") >= 0 || n.indexOf("subspacestabilizer") >= 0;
}

function etWarpEffect() {
    var names = ["Warp Stabilizer", "Verkrümmungsstabilisierung"];
    for (var i = 0; i < names.length; i++) {
        try { var fx = qe.project.getVideoEffectByName(names[i]); if (fx) return fx; } catch (e) {}
    }
    try {
        var list = qe.project.getVideoEffectList();
        if (typeof list === "string") list = list.split(",");
        for (var j = 0; j < list.length; j++) {
            if (etIsWarpName(list[j])) return qe.project.getVideoEffectByName(list[j]);
        }
    } catch (e2) {}
    return null;
}

function etHasWarp(clip) {
    for (var i = 0; i < clip.components.numItems; i++) {
        var c = clip.components[i];
        if (etIsWarpName(c.matchName) || etIsWarpName(c.displayName)) return true;
    }
    return false;
}

function etHasSpeed(clip) {
    try { if (Math.abs(clip.getSpeed() - 1) > 0.0001) return true; } catch (e) {}
    try { if (clip.isSpeedReversed()) return true; } catch (e2) {}
    for (var i = 0; i < clip.components.numItems; i++) {
        var c = clip.components[i];
        if (!/time ?remap|zeit-?neuzuordnung/i.test(c.matchName + " " + c.displayName)) continue;
        for (var p = 0; p < c.properties.numItems; p++) {
            var pr = c.properties[p];
            try { if (pr.isTimeVarying()) return true; } catch (e3) {}
            try {
                var v = pr.getValue();
                if (/speed|geschwindigkeit/i.test(pr.displayName) && typeof v === "number" && Math.abs(v - 100) > 0.01) return true;
            } catch (e4) {}
        }
    }
    return false;
}

function etClipAt(seq, t, ticks) {
    var tr = seq.videoTracks[t];
    for (var i = 0; i < tr.clips.numItems; i++) {
        if (String(tr.clips[i].start.ticks) === String(ticks)) return tr.clips[i];
    }
    return null;
}

// QE item for a standard-DOM clip: the n-th non-empty item on the same track.
function etQeItem(seq, t, ticks) {
    var tr = seq.videoTracks[t], idx = -1;
    for (var i = 0; i < tr.clips.numItems; i++) {
        if (String(tr.clips[i].start.ticks) === String(ticks)) { idx = i; break; }
    }
    if (idx < 0) return null;
    var qt = qe.project.getActiveSequence().getVideoTrackAt(t), n = -1;
    for (var j = 0; j < qt.numItems; j++) {
        var it = qt.getItemAt(j);
        if (!it || it.type === "Empty") continue;
        if (++n === idx) return it;
    }
    return null;
}

function etTrackItemsOf(tracks, nodeId) {
    var out = [];
    for (var t = 0; t < tracks.numTracks; t++) {
        for (var i = 0; i < tracks[t].clips.numItems; i++) {
            var c = tracks[t].clips[i];
            try { if (c.projectItem && c.projectItem.nodeId === nodeId) out.push(c); } catch (e) {}
        }
    }
    return out;
}

function etAudioSnapshot(seq) {
    var out = [];
    for (var t = 0; t < seq.audioTracks.numTracks; t++) {
        var tr = seq.audioTracks[t];
        for (var i = 0; i < tr.clips.numItems; i++) out.push(t + "|" + tr.clips[i].start.ticks + "|" + tr.clips[i].end.ticks + "|" + tr.clips[i].name);
    }
    return out.join("\n");
}

// Builds a nested sequence from exactly this clip (only its track targeted, in/out on the clip).
function etMakeNest(seq, t, clip, name) {
    var v = seq.videoTracks, a = seq.audioTracks, vT = [], aT = [], i;
    var inT = seq.getInPointAsTime(), outT = seq.getOutPointAsTime();
    for (i = 0; i < v.numTracks; i++) { vT.push(v[i].isTargeted()); v[i].setTargeted(i === t, true); }
    for (i = 0; i < a.numTracks; i++) { aT.push(a[i].isTargeted()); a[i].setTargeted(false, true); }

    var want = Number(clip.end.ticks) - Number(clip.start.ticks);
    var frame = Number(seq.timebase);
    var outSec = clip.end.seconds, nest = null;
    for (var attempt = 0; attempt < 2; attempt++) {
        seq.setInPoint(clip.start.seconds);
        seq.setOutPoint(outSec);
        nest = seq.createSubsequence(false);
        if (!nest) break;
        var diff = Number(nest.end) - want;  // ticks the nest is too long (+) or too short (-)
        if (Math.abs(diff) < frame / 2) break;
        app.project.deleteSequence(nest);
        nest = null;
        outSec -= diff / 254016000000;
    }

    seq.setInPoint(inT.seconds);
    seq.setOutPoint(outT.seconds);
    for (i = 0; i < v.numTracks; i++) v[i].setTargeted(vT[i], true);
    for (i = 0; i < a.numTracks; i++) a[i].setTargeted(aT[i], true);
    if (nest) nest.name = name;
    return nest;
}

// Replaces the clip with a nest of itself. Returns "ok" or an error.
function etNest(seq, t, clip) {
    var startTicks = clip.start.ticks, startSec = clip.start.seconds, name = clip.name;
    var nest = etMakeNest(seq, t, clip, name + " (Warp)");
    if (!nest) return "Nest konnte nicht erstellt werden";

    // The nest's (empty) audio must not overwrite the clip's real audio: lock audio tracks meanwhile.
    // setLocked wants 1/0: setLocked(true) throws "Illegal Parameter type".
    var before = etAudioSnapshot(seq), a = seq.audioTracks, locks = [], i;
    for (i = 0; i < a.numTracks; i++) {
        try { locks.push(a[i].isLocked()); a[i].setLocked(1); } catch (e) { locks.push(null); }
    }
    clip.remove(false, true);
    seq.videoTracks[t].overwriteClip(nest.projectItem, startSec);
    var placed = etClipAt(seq, t, startTicks);
    for (i = 0; i < a.numTracks; i++) {
        try { if (locks[i] !== null) a[i].setLocked(locks[i] ? 1 : 0); } catch (e2) {}
    }
    if (!placed) {
        // Locked tracks blocked the overwrite: try again unlocked.
        seq.videoTracks[t].overwriteClip(nest.projectItem, startSec);
        placed = etClipAt(seq, t, startTicks);
    }
    var stray = etTrackItemsOf(seq.audioTracks, nest.projectItem.nodeId);
    for (i = 0; i < stray.length; i++) stray[i].remove(false, true);

    if (!placed) return "Nest liegt nicht an der Clip-Position (⌘Z zum Rückgängigmachen)";
    if (etAudioSnapshot(seq) !== before) return "Audio hat sich beim Nesten verändert, bitte prüfen (⌘Z zum Rückgängigmachen)";
    return "ok";
}

function etWarp() {
    var seq = app.project.activeSequence;
    if (!seq) return "Keine Sequenz offen";
    app.enableQE();
    var fx = etWarpEffect();
    if (!fx) return "Effekt Warp Stabilizer nicht gefunden";

    var sel = [];
    for (var t = 0; t < seq.videoTracks.numTracks; t++) {
        var tr = seq.videoTracks[t];
        for (var i = 0; i < tr.clips.numItems; i++) {
            if (tr.clips[i].isSelected()) sel.push({ t: t, ticks: tr.clips[i].start.ticks, name: tr.clips[i].name });
        }
    }
    if (!sel.length) return "Keinen Videoclip markiert";

    var added = 0, nested = 0, had = 0, errs = [];
    for (var s = 0; s < sel.length; s++) {
        var it = sel[s], clip = etClipAt(seq, it.t, it.ticks);
        if (!clip) { errs.push(it.name + ": nicht mehr gefunden"); continue; }
        if (etHasWarp(clip)) { had++; continue; }
        if (etHasSpeed(clip)) {
            var r = etNest(seq, it.t, clip);
            if (r !== "ok") errs.push(it.name + ": " + r);
            if (r === "ok" || r.indexOf("Audio") === 0) nested++;
            else continue;  // no nest in place: Warp would fail on the speed clip
            clip = etClipAt(seq, it.t, it.ticks);
        }
        var q = etQeItem(seq, it.t, it.ticks);
        if (!q) { errs.push(it.name + ": QE-Clip nicht gefunden"); continue; }
        q.addVideoEffect(fx);
        if (etHasWarp(etClipAt(seq, it.t, it.ticks))) added++;
        else errs.push(it.name + ": Effekt wurde nicht angewendet");
    }

    var msg = "Warp Stabilizer: " + added + (added === 1 ? " Clip" : " Clips");
    if (nested) msg += " (" + nested + " genestet)";
    if (had) msg += ", " + had + " hatte" + (had === 1 ? "" : "n") + " ihn schon";
    if (errs.length) msg = "Fehler – " + msg + "\n" + errs.join("\n");
    return msg;
}
