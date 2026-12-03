<script module lang="ts">
  import arrowLeft from "@design-icons/arrow-left.svg?raw";
  import caretRight from "@design-icons/caret-right.svg?raw";
  import check from "@design-icons/check.svg?raw";
  import clockCounterClockwiseFill from "@design-icons/clock-counter-clockwise-fill.svg?raw";
  import clockCounterClockwise from "@design-icons/clock-counter-clockwise.svg?raw";
  import cloudSlash from "@design-icons/cloud-slash.svg?raw";
  import copy from "@design-icons/copy.svg?raw";
  import downloadSimple from "@design-icons/download-simple.svg?raw";
  import exportIcon from "@design-icons/export.svg?raw";
  import fileArrowUp from "@design-icons/file-arrow-up.svg?raw";
  import fileX from "@design-icons/file-x.svg?raw";
  import folderOpen from "@design-icons/folder-open.svg?raw";
  import gearSixFill from "@design-icons/gear-six-fill.svg?raw";
  import gearSix from "@design-icons/gear-six.svg?raw";
  import hardDrive from "@design-icons/hard-drive.svg?raw";
  import info from "@design-icons/info.svg?raw";
  import microphoneFill from "@design-icons/microphone-fill.svg?raw";
  import microphoneSlash from "@design-icons/microphone-slash.svg?raw";
  import microphone from "@design-icons/microphone.svg?raw";
  import pause from "@design-icons/pause.svg?raw";
  import play from "@design-icons/play.svg?raw";
  import plus from "@design-icons/plus.svg?raw";
  import shieldCheck from "@design-icons/shield-check.svg?raw";
  import thumbsDown from "@design-icons/thumbs-down.svg?raw";
  import thumbsUp from "@design-icons/thumbs-up.svg?raw";
  import trash from "@design-icons/trash.svg?raw";
  import warningCircle from "@design-icons/warning-circle.svg?raw";
  import wifiHigh from "@design-icons/wifi-high.svg?raw";
  import x from "@design-icons/x.svg?raw";

  const ICONS = {
    "arrow-left": arrowLeft,
    "caret-right": caretRight,
    check,
    "clock-counter-clockwise": clockCounterClockwise,
    "clock-counter-clockwise-fill": clockCounterClockwiseFill,
    "cloud-slash": cloudSlash,
    copy,
    "download-simple": downloadSimple,
    export: exportIcon,
    "file-arrow-up": fileArrowUp,
    "file-x": fileX,
    "folder-open": folderOpen,
    "gear-six": gearSix,
    "gear-six-fill": gearSixFill,
    "hard-drive": hardDrive,
    info,
    microphone,
    "microphone-fill": microphoneFill,
    "microphone-slash": microphoneSlash,
    pause,
    play,
    plus,
    "shield-check": shieldCheck,
    "thumbs-down": thumbsDown,
    "thumbs-up": thumbsUp,
    trash,
    "warning-circle": warningCircle,
    "wifi-high": wifiHigh,
    x,
  } as const;

  export type IconName = keyof typeof ICONS;
</script>

<script lang="ts">

  interface Props {
    name: IconName;
    size?: number | string;
    class?: string;
  }

  let { name, size = 20, class: className = "" }: Props = $props();

  let cssSize = $derived(typeof size === "number" ? `${size}px` : size);
</script>

<span
  class={`komz-icon ${className}`}
  style:width={cssSize}
  style:height={cssSize}
  aria-hidden="true"
>
  {@html ICONS[name]}
</span>

<style>
  .komz-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    line-height: 0;
  }

  .komz-icon :global(svg) {
    width: 100%;
    height: 100%;
    display: block;
    fill: currentColor;
  }
</style>
