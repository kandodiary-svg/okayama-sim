  return { TYPES, typeOf, build, mount, warm, pose, frame, envOf, openTo, pack, voxels, K, live, METER, setFare: (f) => { FARE = Object.assign(FARE, f); if (atlasC) { drawAtlas(atlasC.getContext("2d")); atlasT.needsUpdate = true; } }, geoOf: (k) => GEO[k] };
})();
if (typeof window !== "undefined") window.__CarKit = CarKit;
