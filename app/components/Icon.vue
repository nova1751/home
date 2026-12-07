<script lang="ts">
import { defineComponent, h, type PropType, type VNode } from "vue";
import type { IconDef, SvgNode } from "~/utils/icons";

const renderNodes = (nodes: readonly SvgNode[]): VNode[] =>
  nodes.map(([tag, attrs, ch]) => h(tag, attrs, ch ? renderNodes(ch) : undefined));

export default defineComponent({
  name: "Icon",
  props: {
    icon: { type: Object as PropType<IconDef>, required: true },
    size: { type: [Number, String], default: undefined },
    color: { type: String, default: undefined },
  },
  setup(props) {
    return () => {
      const s = props.size;
      const fontSize = s === undefined ? undefined : typeof s === "number" || /^\d+$/.test(s) ? `${s}px` : s;
      return h("span", { class: "i-icon", style: { fontSize, color: props.color } }, [
        h("svg", { width: "1em", height: "1em", viewBox: props.icon.vb, fill: props.icon.fill ?? "none", xmlns: "http://www.w3.org/2000/svg" }, renderNodes(props.icon.nodes)),
      ]);
    };
  },
});
</script>
