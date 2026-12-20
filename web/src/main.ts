import { mount } from "svelte";
import "@fontsource-variable/montserrat";
import "@fontsource-variable/public-sans";
import App from "./App.svelte";
import "./styles.css";

mount(App, { target: document.getElementById("app") as HTMLElement });
