import { mount } from "svelte";
import "@fontsource-variable/inter";
import App from "./App.svelte";
import "./styles.css";

mount(App, { target: document.getElementById("app") as HTMLElement });
