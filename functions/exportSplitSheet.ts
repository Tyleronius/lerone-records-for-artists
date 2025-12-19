import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';
import { jsPDF } from 'npm:jspdf@2.5.2';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { projectId, trackId } = await req.json();

    if (!projectId) {
      return Response.json({ error: 'Project ID required' }, { status: 400 });
    }

    // Fetch project details
    const projects = await base44.asServiceRole.entities.Project.filter({ id: projectId });
    const project = projects[0];

    if (!project) {
      return Response.json({ error: 'Project not found' }, { status: 404 });
    }

    // Fetch artist details
    const artists = await base44.asServiceRole.entities.Artist.filter({ id: project.artist_id });
    const artist = artists[0];

    // Fetch splits
    const query = trackId 
      ? { project_id: projectId, track_id: trackId, is_current: true }
      : { project_id: projectId, is_current: true };
    
    const allSplits = await base44.asServiceRole.entities.Split.filter(query);
    const splits = allSplits.filter(s => !trackId || !s.track_id || s.track_id === trackId);

    // Fetch track if applicable
    let track = null;
    if (trackId) {
      const tracks = await base44.asServiceRole.entities.Track.filter({ id: trackId });
      track = tracks[0];
    }

    // Create PDF
    const doc = new jsPDF();
    let yPosition = 20;

    // Header
    doc.setFontSize(20);
    doc.text('SPLIT SHEET', 105, yPosition, { align: 'center' });
    yPosition += 15;

    // Project Info
    doc.setFontSize(12);
    doc.text(`Project: ${project.name}`, 20, yPosition);
    yPosition += 7;
    doc.text(`Artist: ${artist?.stage_name || 'Unknown'}`, 20, yPosition);
    yPosition += 7;

    if (track) {
      doc.text(`Track: ${track.track_number}. ${track.title}`, 20, yPosition);
      yPosition += 7;
    }

    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, 20, yPosition);
    yPosition += 15;

    // Table Header
    doc.setFillColor(200, 200, 200);
    doc.rect(20, yPosition, 170, 8, 'F');
    doc.setFontSize(10);
    doc.text('Name', 25, yPosition + 5);
    doc.text('Role', 80, yPosition + 5);
    doc.text('Type', 120, yPosition + 5);
    doc.text('Split %', 160, yPosition + 5);
    yPosition += 8;

    // Splits
    const masterSplits = splits.filter(s => s.split_type === 'MASTER' || s.split_type === 'BOTH');
    const publishingSplits = splits.filter(s => s.split_type === 'PUBLISHING' || s.split_type === 'BOTH');

    // Master Rights
    if (masterSplits.length > 0) {
      yPosition += 5;
      doc.setFontSize(11);
      doc.setFont(undefined, 'bold');
      doc.text('MASTER RIGHTS', 20, yPosition);
      doc.setFont(undefined, 'normal');
      yPosition += 5;

      masterSplits.forEach((split) => {
        if (yPosition > 270) {
          doc.addPage();
          yPosition = 20;
        }

        doc.setFontSize(9);
        doc.text(split.collaborator_name, 25, yPosition);
        doc.text(split.role.replace(/_/g, ' '), 80, yPosition);
        doc.text(split.split_type, 120, yPosition);
        doc.text(`${split.split_percentage}%`, 160, yPosition);
        
        if (split.contact_info) {
          yPosition += 4;
          doc.setFontSize(8);
          doc.setTextColor(100, 100, 100);
          doc.text(split.contact_info, 25, yPosition);
          doc.setTextColor(0, 0, 0);
        }
        
        yPosition += 7;
      });

      // Total
      const masterTotal = masterSplits.reduce((sum, s) => sum + (s.split_percentage || 0), 0);
      doc.setFont(undefined, 'bold');
      doc.text(`Total: ${masterTotal}%`, 160, yPosition);
      doc.setFont(undefined, 'normal');
      yPosition += 10;
    }

    // Publishing Rights
    if (publishingSplits.length > 0) {
      yPosition += 5;
      doc.setFontSize(11);
      doc.setFont(undefined, 'bold');
      doc.text('PUBLISHING RIGHTS', 20, yPosition);
      doc.setFont(undefined, 'normal');
      yPosition += 5;

      publishingSplits.forEach((split) => {
        if (yPosition > 270) {
          doc.addPage();
          yPosition = 20;
        }

        doc.setFontSize(9);
        doc.text(split.collaborator_name, 25, yPosition);
        doc.text(split.role.replace(/_/g, ' '), 80, yPosition);
        doc.text(split.split_type, 120, yPosition);
        doc.text(`${split.split_percentage}%`, 160, yPosition);
        
        if (split.contact_info) {
          yPosition += 4;
          doc.setFontSize(8);
          doc.setTextColor(100, 100, 100);
          doc.text(split.contact_info, 25, yPosition);
          doc.setTextColor(0, 0, 0);
        }
        
        yPosition += 7;
      });

      // Total
      const publishingTotal = publishingSplits.reduce((sum, s) => sum + (s.split_percentage || 0), 0);
      doc.setFont(undefined, 'bold');
      doc.text(`Total: ${publishingTotal}%`, 160, yPosition);
      doc.setFont(undefined, 'normal');
      yPosition += 10;
    }

    // Footer with signatures
    if (yPosition > 220) {
      doc.addPage();
      yPosition = 20;
    }

    yPosition += 20;
    doc.setFontSize(10);
    doc.text('AGREEMENT', 20, yPosition);
    yPosition += 7;
    doc.setFontSize(8);
    doc.text('All parties agree to the split percentages outlined above.', 20, yPosition);
    yPosition += 15;

    // Signature lines
    splits.forEach((split, idx) => {
      if (yPosition > 260) {
        doc.addPage();
        yPosition = 20;
      }
      doc.line(20, yPosition, 90, yPosition);
      yPosition += 5;
      doc.text(`${split.collaborator_name} (${split.role.replace(/_/g, ' ')})`, 20, yPosition);
      yPosition += 3;
      doc.text(`Date: _________________`, 20, yPosition);
      yPosition += 12;
    });

    const pdfBytes = doc.output('arraybuffer');

    return new Response(pdfBytes, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${project.name.replace(/[^a-z0-9]/gi, '_')}_split_sheet.pdf"`
      }
    });
  } catch (error) {
    console.error('Error generating split sheet:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});