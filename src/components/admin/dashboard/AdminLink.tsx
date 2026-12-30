import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

/** Link to an admin address supplied by the server, such as "/admin/enquiries?id=…". */
export function AdminLink({
  to,
  className,
  children,
  ...rest
}: {
  to: string;
  className?: string;
  children: ReactNode;
  "aria-label"?: string;
}) {
  const [path = "/admin", query = ""] = to.split("?");
  return (
    <Link
      to={path as never}
      search={Object.fromEntries(new URLSearchParams(query)) as never}
      className={className}
      {...rest}
    >
      {children}
    </Link>
  );
}
