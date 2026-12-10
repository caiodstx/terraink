import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { IconType } from "react-icons";
import {
  FaBuilding,
  FaCamera,
  FaCircle,
  FaFlag,
  FaHeart,
  FaHouse,
  FaLocationDot,
  FaMoon,
  FaPaperPlane,
  FaRegSnowflake,
  FaShop,
  FaSquare,
  FaStar,
  FaSun,
  FaTree,
  FaXmark,
} from "react-icons/fa6";
import { IoMdFlower } from "react-icons/io";
import { SlTarget } from "react-icons/sl";
import type { MarkerIconDefinition } from "@/features/markers/domain/types";
import { MARKER_FEATURED_ICON_COUNT } from "@/features/markers/infrastructure/constants";

function createSvgIcon(id: string, label: string, component: IconType) {
  return {
    id,
    label,
    source: "predefined",
    kind: "svg",
    component,
    svgMarkup: renderToStaticMarkup(
      createElement(component, {
        size: 24,
        color: "currentColor",
        "aria-hidden": true,
      }),
    ),
  } satisfies MarkerIconDefinition;
}

function createImageIcon(id: string, label: string, sourcePath: string) {
  return {
    id,
    label,
    source: "predefined",
    kind: "image",
    dataUrl: sourcePath,
    tintWithMarkerColor: true,
  } satisfies MarkerIconDefinition;
}

export const predefinedMarkerIcons: MarkerIconDefinition[] = [
  createImageIcon("app-marker", "Mapagrama", "/assets/marker.svg"),
  createSvgIcon("pin", "Chincheta", FaLocationDot),
  createSvgIcon("heart", "Corazón", FaHeart),
  createSvgIcon("home", "Casa", FaHouse),
  createSvgIcon("star", "Estrella", FaStar),
  createSvgIcon("circle", "Círculo", FaCircle),
  createSvgIcon("square", "Cuadrado", FaSquare),
  createSvgIcon("x", "Equis", FaXmark),
  createSvgIcon("target", "Diana", SlTarget),
  createSvgIcon("sun", "Sol", FaSun),
  createSvgIcon("moon", "Luna", FaMoon),
  createSvgIcon("building", "Edificio", FaBuilding),
  createSvgIcon("send", "Avión de papel", FaPaperPlane),
  createSvgIcon("snowflake", "Copo de nieve", FaRegSnowflake),
  createSvgIcon("shop", "Tienda", FaShop),
  createSvgIcon("camera", "Cámara", FaCamera),
  createSvgIcon("flower", "Flor", IoMdFlower),
  createSvgIcon("tree", "Árbol", FaTree),
  createSvgIcon("flag", "Bandera", FaFlag),
];

export const featuredMarkerIcons = predefinedMarkerIcons.slice(
  0,
  MARKER_FEATURED_ICON_COUNT,
);

export function getAllMarkerIcons(customIcons: MarkerIconDefinition[]) {
  return [...predefinedMarkerIcons, ...customIcons];
}

export function findMarkerIcon(
  iconId: string,
  customIcons: MarkerIconDefinition[],
) {
  return (
    getAllMarkerIcons(customIcons).find((icon) => icon.id === iconId) ?? null
  );
}
