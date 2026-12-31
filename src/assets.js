import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import rockAlbedoAsset from "../assets/textures/rock_albedo.jpg";
import rockNormalAsset from "../assets/textures/rock_normal.jpg";
import trailDetailAsset from "../assets/textures/trail_detail.jpg";
import mudAlbedoAsset from "../assets/textures/mud_albedo.jpg";
import mudNormalAsset from "../assets/textures/mud_normal.jpg";
import mossAlbedoAsset from "../assets/textures/moss_albedo.jpg";
import barkAlbedoAsset from "../assets/textures/bark_albedo.jpg";
import barkNormalAsset from "../assets/textures/bark_normal.jpg";
import woodAlbedoAsset from "../assets/textures/wood_albedo.jpg";
import woodNormalAsset from "../assets/textures/wood_normal.jpg";
import skyHdrUrl from "../assets/env/sky.hdr?url";
import riderGlbUrl from "../assets/models/rider.glb?url";
import ostUrl from "../assets/audio/ost.mp3";
import mixFilmUrl from "../assets/audio/mixFilm.mp4";

export const rockAlbedoUrl = rockAlbedoAsset;
export const rockNormalUrl = rockNormalAsset;
export const trailDetailUrl = trailDetailAsset;
export const mudAlbedoUrl = mudAlbedoAsset;
export const mudNormalUrl = mudNormalAsset;
export const mossAlbedoUrl = mossAlbedoAsset;
export const barkAlbedoUrl = barkAlbedoAsset;
export const barkNormalUrl = barkNormalAsset;
export const woodAlbedoUrl = woodAlbedoAsset;
export const woodNormalUrl = woodNormalAsset;
export const OST_URL = ostUrl;
export const MIX_FILM_URL = mixFilmUrl;

async function fetchBuffer(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
  return res.arrayBuffer();
}

function extractRiderModel(gltf) {
  const model = {
    joints: gltf.parser.json.extras.joints,
    order: gltf.parser.json.extras.order,
  };
  gltf.scene.traverse((obj) => {
    if (!obj.isMesh) return;
    const g = obj.geometry;
    model[obj.name] = {
      p: g.attributes.position.array,
      uv: g.attributes.uv?.array,
      j: g.attributes.skinIndex?.array,
      w: g.attributes.skinWeight?.array,
      i: g.index.array,
    };
  });
  return model;
}

const [riderGltf, skyHdrBuf] = await Promise.all([
  new GLTFLoader().loadAsync(riderGlbUrl),
  fetchBuffer(skyHdrUrl),
]);

export const skyHdrBuffer = skyHdrBuf;
export const riderModel = extractRiderModel(riderGltf);
