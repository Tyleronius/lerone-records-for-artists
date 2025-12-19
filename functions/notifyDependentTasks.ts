import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { checklistId, completedItemIndex } = await req.json();

    if (!checklistId || completedItemIndex === undefined) {
      return Response.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Fetch the checklist
    const checklists = await base44.asServiceRole.entities.AppliedChecklist.filter({ id: checklistId });
    const checklist = checklists[0];

    if (!checklist) {
      return Response.json({ error: 'Checklist not found' }, { status: 404 });
    }

    const completedItem = checklist.items[completedItemIndex];
    const notificationsCreated = [];

    // Find all tasks that depend on the completed task
    for (let i = 0; i < checklist.items.length; i++) {
      const item = checklist.items[i];
      
      // Check if this item depends on the completed item
      if (item.depends_on && item.depends_on.includes(completedItemIndex)) {
        // Check if all dependencies are now complete
        const allDependenciesMet = item.depends_on.every(depIndex => {
          return checklist.items[depIndex]?.is_done === true;
        });

        // Only notify if all dependencies are met and task is not already done
        if (allDependenciesMet && !item.is_done && item.assigned_to_user_id) {
          // Create notification
          const notification = await base44.asServiceRole.entities.Notification.create({
            user_id: item.assigned_to_user_id,
            title: 'Task Ready',
            message: `Your task "${item.title}" is now ready! The prerequisite "${completedItem.title}" has been completed.`,
            type: 'task',
            link: `/project-detail?id=${checklist.project_id}`,
            related_entity_id: checklistId,
            is_read: false
          });

          notificationsCreated.push(notification);
        }
      }
    }

    return Response.json({
      success: true,
      notificationsCreated: notificationsCreated.length,
      notifications: notificationsCreated
    });
  } catch (error) {
    console.error('Error notifying dependent tasks:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});