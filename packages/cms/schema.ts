// Welcome to your schema
//   Schema driven development is Keystone's modus operandi
//
// This file is where we define the lists, fields and hooks for our data.
// If you want to learn more about how lists are configured, please read
// - https://keystonejs.com/docs/config/lists

import { list } from '@keystone-6/core'

// see https://keystonejs.com/docs/fields/overview for the full list of fields
//   this is a few common fields for an example
import { password, text, timestamp } from '@keystone-6/core/fields'

import { authenticatedAccess } from './access'
// when using Typescript, you can refine your types to a stricter subset by importing
// the generated types from './generated/keystone/types'
import type { Lists } from './generated/keystone/types'
import { Graph } from './lists/graph'
import {
  GraphAnnotation,
  GraphAnnotationComment,
} from './lists/graph-annotation'
import { Illustration } from './lists/illustration'
import { Story } from './lists/story'

export const lists = {
  User: list({
    ui: {
      label: '使用者',
    },
    access: authenticatedAccess,

    // this is the fields for our User list
    fields: {
      // by adding isRequired, we enforce that every User should have a name
      //   if no name is provided, an error will be displayed
      name: text({ validation: { isRequired: true } }),

      email: text({
        validation: { isRequired: true },
        // by adding isIndexed: 'unique', we're saying that no user can have the same
        // email as another user - this may or may not be a good idea for your project
        isIndexed: 'unique',
      }),

      password: password({ validation: { isRequired: true } }),

      createdAt: timestamp({
        // this sets the timestamp to Date.now() when the user is first created
        defaultValue: { kind: 'now' },
      }),
    },
  }),
  Story,
  Graph,
  GraphAnnotation,
  GraphAnnotationComment,
  Illustration,
} satisfies Lists
