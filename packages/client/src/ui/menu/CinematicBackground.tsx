import still from "../../../../../assets/menu/background/chamber.webp";

/**
 * Lies between the 3D view and the menu. While the chamber loads, or if it never can, a picture of it stands in; then it fades into the
 * living one. The shading on top keeps text readable and draws the eye to the core.
 */
export function CinematicBackground({ live, open }: { live: boolean; open?: boolean }) {
  return <div className={`backdrop${live ? " live" : ""}${open ? " open" : ""}`} aria-hidden="true"><img src={still} alt="" draggable={false} /><i className="shade" /></div>;
}
