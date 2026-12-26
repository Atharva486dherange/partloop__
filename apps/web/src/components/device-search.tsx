import Form from "next/form";
import { ArrowRight, Search } from "lucide-react";

export function DeviceSearch({
  query = "",
  id,
  placeholder = "Search by manufacturer or model (e.g. Lenovo ThinkPad T480, 20L5)...",
  buttonLabel = "Search devices",
}: {
  query?: string;
  id: string;
  placeholder?: string;
  buttonLabel?: string;
}) {
  return (
    <Form action="/devices" className="device-search" role="search">
      <label htmlFor={id} className="sr-only">
        Search manufacturer, model, or machine type
      </label>
      <div className="device-search-input">
        <Search size={18} aria-hidden="true" />
        <input
          id={id}
          type="search"
          name="q"
          defaultValue={query}
          maxLength={80}
          placeholder={placeholder}
        />
      </div>
      <button className="button primary" type="submit">
        <span>{buttonLabel}</span>
        <ArrowRight size={15} aria-hidden="true" />
      </button>
    </Form>
  );
}
