import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const classId = req.nextUrl.searchParams.get("class_id");
  if (!classId) {
    return NextResponse.json([]);
  }

  try {
    const body = new URLSearchParams({ class_id: classId });
    const res = await fetch("https://allsaintspublicschool.com/welcome/getSections", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      cache: "no-store",
    });
    if (!res.ok) {
      return NextResponse.json([]);
    }
    const data = await res.json();
    return NextResponse.json(Array.isArray(data) ? data : []);
  } catch {
    return NextResponse.json([]);
  }
}
