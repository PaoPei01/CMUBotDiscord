import { assertAdminApiAuth } from "../../../../lib/auth";
import { getTicketById } from "../../../../lib/verificationDb";

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
): Promise<Response> {
  if (!(await assertAdminApiAuth())) {
    return new Response("Admin authentication required", { status: 401 });
  }

  const ticket = await getTicketById(params.id);
  if (!ticket || !ticket.transcript_markdown) {
    return new Response("Transcript not found", { status: 404 });
  }

  return new Response(ticket.transcript_markdown, {
    headers: {
      "Content-Disposition": `attachment; filename="ticket-${ticket.ticket_number}.md"`,
      "Content-Type": "text/markdown; charset=utf-8"
    }
  });
}
