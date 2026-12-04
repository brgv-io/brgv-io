import type { FormEvent } from 'react'
import {
  Questionnaire,
  QuestionnaireActions,
  QuestionnaireChoice,
  QuestionnaireChoiceDescription,
  QuestionnaireChoices,
  QuestionnaireDescription,
  QuestionnaireError,
  QuestionnaireInput,
  QuestionnaireItem,
  QuestionnaireNext,
  QuestionnairePrevious,
  QuestionnaireProgress,
  QuestionnaireSkip,
  QuestionnaireSubmit,
  QuestionnaireTitle,
} from '@brgv/thread/ui/questionnaire'
import { Row, Specimen } from './specimen.tsx'

const SEATS = [
  { value: 'window', name: 'Window', says: 'A view, and a wall to lean on.' },
  { value: 'aisle', name: 'Aisle', says: 'Easy to get up from.' },
  { value: 'middle', name: 'Middle', says: 'None left.', disabled: true },
]

// Each questionnaire is told its questions, so its progress and buttons are right before any question is drawn.
const THREE = [{ name: 'fruit', required: true }, { name: 'days' }, { name: 'note' }]
const SEAT = [{ name: 'seat', required: true, choices: SEATS.map(({ value, disabled }) => ({ value, disabled })) }]

/** Keeps the page where it is: a form that is sent would reload it. */
const stay = (event: FormEvent) => event.preventDefault()

/** All four buttons: the questionnaire shows the ones that fit the question it is on. */
function Actions() {
  return (
    <QuestionnaireActions>
      <QuestionnairePrevious />
      <QuestionnaireSkip />
      <QuestionnaireNext />
      <QuestionnaireSubmit />
    </QuestionnaireActions>
  )
}

export default function QuestionnaireDemo() {
  return (
    <Specimen className="max-w-md">
      <Row label="Three questions: choose one, choose several, type" className="flex-col items-stretch">
        <Questionnaire defaultItem="fruit" items={THREE} onSubmit={stay}>
          <QuestionnaireProgress />
          <QuestionnaireItem name="fruit" required>
            <QuestionnaireTitle>Which fruit do you like best?</QuestionnaireTitle>
            <QuestionnaireDescription>Choose one.</QuestionnaireDescription>
            <QuestionnaireChoices>
              {['Apple', 'Pear', 'Plum'].map(fruit => (
                <QuestionnaireChoice key={fruit} value={fruit}>
                  {fruit}
                </QuestionnaireChoice>
              ))}
            </QuestionnaireChoices>
            <QuestionnaireError />
          </QuestionnaireItem>
          <QuestionnaireItem name="days" multiple>
            <QuestionnaireTitle>Which days suit you?</QuestionnaireTitle>
            <QuestionnaireDescription>Choose any that do, or skip.</QuestionnaireDescription>
            <QuestionnaireChoices>
              {['Monday', 'Wednesday', 'Friday'].map(day => (
                <QuestionnaireChoice key={day} value={day}>
                  {day}
                </QuestionnaireChoice>
              ))}
            </QuestionnaireChoices>
            <QuestionnaireError />
          </QuestionnaireItem>
          <QuestionnaireItem name="note">
            <QuestionnaireTitle>Anything to add?</QuestionnaireTitle>
            <QuestionnaireDescription>A few words, or skip.</QuestionnaireDescription>
            <QuestionnaireInput aria-label="Anything to add" placeholder="Type a note" />
            <QuestionnaireError>Type an answer or skip this question.</QuestionnaireError>
          </QuestionnaireItem>
          <Actions />
        </Questionnaire>
      </Row>
      <Row label="Choices with a second line and a letter key, one disabled" className="flex-col items-stretch">
        <Questionnaire defaultItem="seat" items={SEAT} shortcuts="letters" onSubmit={stay}>
          <QuestionnaireItem name="seat" required>
            <QuestionnaireTitle>Which seat would you like?</QuestionnaireTitle>
            <QuestionnaireChoices>
              {SEATS.map(seat => (
                <QuestionnaireChoice key={seat.value} value={seat.value} disabled={seat.disabled}>
                  {seat.name}
                  <QuestionnaireChoiceDescription>{seat.says}</QuestionnaireChoiceDescription>
                </QuestionnaireChoice>
              ))}
            </QuestionnaireChoices>
            <QuestionnaireError />
          </QuestionnaireItem>
          <Actions />
        </Questionnaire>
      </Row>
    </Specimen>
  )
}
